export class HttpError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const unautharized = () => new HttpError(401, 'unautharized', 'Please log in!');
export const forbidden = () => new HttpError(403, 'forbidden', 'You are not allowed to do this!');
export const notFound = (what = 'Not found!') => new HttpError(404, 'not_found!', what);
export const badRequest = (message: string) => new HttpError(400, 'bad_request', message);
