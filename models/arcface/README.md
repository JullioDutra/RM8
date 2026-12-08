# ArcFace (reconhecimento facial)

- Origem: InsightFace, pacote `buffalo_s` (v0.7), arquivo `w600k_mbf.onnx`
  (MobileFaceNet treinado no WebFace600K, saída 512-d).
  https://github.com/deepinsight/insightface/releases/download/v0.7/buffalo_s.zip
- Convertido por `scripts/convert-arcface.py` (pesos int8 por canal; diferença para o
  original: similaridade ≥ 0,994 nos testes).
- Rodado no navegador por `src/lib/arcface.ts` (TensorFlow.js do face-api).
- `npm install` (scripts/copy-models.mjs) copia para `public/models/arcface.*`.

Licença dos pesos: a InsightFace disponibiliza os modelos pré-treinados para uso
**não comercial**. O site do RM8 é de um grupo de jovens de paróquia, sem fins lucrativos.
