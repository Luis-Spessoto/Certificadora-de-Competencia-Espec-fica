// Leitor de CSV simples: aceita separador "," ou ";", textos entre aspas e BOM do Excel.
export function lerCsv(texto: string): string[][] {
  const t = String(texto).replace(/^\uFEFF/, '');
  const primeiraLinha = t.split(/\r?\n/, 1)[0] ?? '';
  const virgulas = (primeiraLinha.match(/,/g) || []).length;
  const pontoVirgulas = (primeiraLinha.match(/;/g) || []).length;
  const delimitador = pontoVirgulas > virgulas ? ';' : ',';

  const registros: string[][] = [];
  let campo = '';
  let linha: string[] = [];
  let entreAspas = false;

  const fecharLinha = (): void => {
    linha.push(campo);
    campo = '';
    if (linha.some((c) => c.trim() !== '')) registros.push(linha);
    linha = [];
  };

  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (entreAspas) {
      if (c === '"') {
        if (t[i + 1] === '"') {
          campo += '"';
          i++;
        } else {
          entreAspas = false;
        }
      } else {
        campo += c;
      }
    } else if (c === '"') {
      entreAspas = true;
    } else if (c === delimitador) {
      linha.push(campo);
      campo = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      fecharLinha();
    } else {
      campo += c;
    }
  }
  if (campo !== '' || linha.length > 0) fecharLinha();
  return registros;
}
