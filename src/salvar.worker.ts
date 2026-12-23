// Compacta o save fora da tela, para o jogo não travar enquanto salva.
import { compressToUTF16 } from 'lz-string';
self.onmessage = (e: MessageEvent<{ n: number; txt: string }>) => { (self as unknown as Worker).postMessage({ n: e.data.n, txt: compressToUTF16(e.data.txt) }); };
