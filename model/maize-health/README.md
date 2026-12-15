# Crop specialist model attribution

`corn-rice-wheat-vit-int8.onnx` is an INT8 dynamically quantized derivative of the ONNX model published at [wambugu71/crop_leaf_diseases_vit_onnx](https://huggingface.co/wambugu71/crop_leaf_diseases_vit_onnx), by Wambugu Kinyua. The upstream repository declares the MIT license. The upstream model card reports 13 classes, including healthy maize, rice, and wheat; its reported validation metrics are self-reported and were not independently reproduced here.

This project quantized the upstream ONNX graph's MatMul weights with ONNX Runtime dynamic quantization. Input preprocessing follows the upstream image processor: RGB resize to 224×224 and channel normalization with mean and standard deviation 0.5. The derived file is about 6.3 MiB.

## Local checks

- Eight held-out PlantVillage healthy-maize examples all returned the maize-healthy class above 0.99.
- Twenty-six PlantDoc field maize examples contained 10 common-rust, 4 gray-leaf-spot, and 12 leaf-blight labels. None returned the maize-healthy class; the specialist model confused some leaf-blight examples with rust or gray spot, so this site uses it only to confirm high-confidence healthy maize. Disease labels fall back to the existing PlantDoc classifier.
- This small check does not establish field accuracy, especially for healthy field maize or Egyptian cultivars.

## MIT License

Copyright (c) 2024 Wambugu Kinyua

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
