"""Converte o ArcFace MobileFaceNet (InsightFace buffalo_s / w600k_mbf.onnx) para o
formato usado no navegador por src/lib/arcface.ts (roda no TensorFlow.js do face-api).

Uso (uma vez; o resultado fica versionado em models/arcface/):
  pip install onnx numpy
  python3 scripts/convert-arcface.py w600k_mbf.onnx models/arcface

Saída:
  graph.json  – lista de operações (Conv / PRelu / Add / Flatten / Gemm com BatchNorm embutido)
  weights.bin – pesos: matrizes grandes em int8 com escala por canal de saída, resto float32
"""
import json, sys
import numpy as np
import onnx
from onnx import numpy_helper, helper

src, out = sys.argv[1], sys.argv[2]
m = onnx.load(src)
g = m.graph
W = {i.name: numpy_helper.to_array(i).astype(np.float32) for i in g.initializer}
attrs = lambda n: {a.name: helper.get_attribute_value(a) for a in n.attribute}

blob = bytearray()
tensors = {}

def add(name, arr, quant=False):
    arr = np.ascontiguousarray(arr, dtype=np.float32)
    entry = {"shape": list(arr.shape), "offset": len(blob)}
    if quant:
        # int8 simétrico por canal de saída (último eixo)
        flat = arr.reshape(-1, arr.shape[-1])
        scale = np.abs(flat).max(axis=0) / 127.0
        scale[scale == 0] = 1.0
        q = np.clip(np.round(flat / scale), -127, 127).astype(np.int8)
        entry["dtype"] = "int8"
        blob.extend(q.tobytes())
        while len(blob) % 4:
            blob.append(0)
        entry["scale"] = len(blob)
        blob.extend(scale.astype(np.float32).tobytes())
    else:
        entry["dtype"] = "float32"
        blob.extend(arr.tobytes())
    tensors[name] = entry
    return name

ops = []
nodes = list(g.node)
for idx, n in enumerate(nodes):
    a = attrs(n)
    if n.op_type == "Conv":
        w = W[n.input[1]]  # [O, I/g, kh, kw]
        b = W[n.input[2]] if len(n.input) > 2 else np.zeros(w.shape[0], np.float32)
        group = a.get("group", 1)
        O, k, kh, kw = w.shape
        assert a.get("dilations", [1, 1]) == [1, 1]
        pads = a.get("pads", [0, 0, 0, 0])
        if group == 1:
            filt = w.transpose(2, 3, 1, 0)  # [kh, kw, I, O]
            kind = "conv"
        else:
            mult = O // group
            # depthwise com multiplicador: canal de entrada c = g*k + i, saída j -> W[g*mult + j, i]
            filt = w.reshape(group, mult, k, kh, kw).transpose(3, 4, 0, 2, 1).reshape(kh, kw, group * k, mult)
            kind = "group"
        ops.append({"op": kind, "in": n.input[0], "out": n.output[0], "w": add(n.input[1], filt, quant=(group == 1)),
                    "b": add(n.output[0] + ":b", b), "stride": a["strides"][0], "pad": pads[0],
                    "group": group, "k": int(k), "mult": int(O // group)})
    elif n.op_type == "PRelu":
        ops.append({"op": "prelu", "in": n.input[0], "out": n.output[0], "a": add(n.input[1], W[n.input[1]].reshape(-1))})
    elif n.op_type == "Add":
        ops.append({"op": "add", "in": n.input[0], "in2": n.input[1], "out": n.output[0]})
    elif n.op_type == "Flatten":
        ops.append({"op": "flatten", "in": n.input[0], "out": n.output[0]})
    elif n.op_type == "Gemm":
        assert a.get("transB") == 1
        w = W[n.input[1]].T  # [in, out]
        b = W[n.input[2]]
        nxt = nodes[idx + 1] if idx + 1 < len(nodes) else None
        out_name = n.output[0]
        if nxt is not None and nxt.op_type == "BatchNormalization":
            gamma, beta, mean, var = (W[x] for x in nxt.input[1:5])
            s = gamma / np.sqrt(var + attrs(nxt).get("epsilon", 1e-5))
            w = w * s
            b = (b - mean) * s + beta
            out_name = nxt.output[0]
        ops.append({"op": "dense", "in": n.input[0], "out": out_name, "w": add(n.input[1], w, quant=True), "b": add(out_name + ":b", b)})
    elif n.op_type == "BatchNormalization":
        assert ops[-1]["op"] == "dense" and ops[-1]["out"] == n.output[0], "BatchNorm só suportado após Gemm"
    else:
        raise SystemExit(f"operação não suportada: {n.op_type}")

graph = {"bytes": len(blob), "input": g.input[0].name, "output": g.output[0].name, "size": 112, "ops": ops, "tensors": tensors}
open(f"{out}/graph.json", "w").write(json.dumps(graph, separators=(",", ":")))
open(f"{out}/weights.bin", "wb").write(bytes(blob))
print(len(ops), "ops,", len(blob), "bytes")
