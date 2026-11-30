// Erro com status HTTP: quem lança escolhe o código (400, 401, 403, 404...) e a mensagem.
export class HttpError extends Error {
  status: number;
  constructor(status: number, mensagem: string) {
    super(mensagem);
    this.name = 'HttpError';
    this.status = status;
  }
}
