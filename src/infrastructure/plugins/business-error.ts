// src/infrastructure/errors/business.error.ts

/**
 * Daftar lengkap HTTP Status Code Standard beserta pengertian kegunaannya.
 */
export const StatusCode = {
  /** 400 Bad Request: Input user salah secara logika/sintaks diluar validasi dasar */
  BadRequest: 400,

  /** 401 Unauthorized: User belum login, token expired, atau kredensial salah */
  Unauthorized: 401,

  /** 402 Payment Required: Akses membutuhkan pembayaran terlebih dahulu (fitur premium) */
  PaymentRequired: 402,

  /** 403 Forbidden: Sudah login tapi tidak punya hak akses/role (misal: user biasa buka menu admin) */
  Forbidden: 403,

  /** 404 Not Found: Data spesifik di database atau resource tidak ditemukan */
  NotFound: 404,

  /** 405 Method Not Allowed: HTTP Method (GET/POST/PUT) tidak diizinkan untuk route ini */
  MethodNotAllowed: 405,

  /** 409 Conflict: Bentrokan data di DB (misal: email yang didaftarkan sudah dipakai) */
  Conflict: 409,

  /** 422 Unprocessable Entity: Sintaks benar tapi melanggar aturan/syarat bisnis aplikasi */
  UnprocessableEntity: 422,

  /** 429 Too Many Requests: User melakukan spamming request / terkena rate limit */
  TooManyRequests: 429,

  /** 500 Internal Server Error: Terjadi crash/error fatal pada sistem server */
  InternalServerError: 500,
} as const;

// Mengonversi properti StatusCode menjadi tipe data untuk TypeScript
export type StatusCodeType = typeof StatusCode[keyof typeof StatusCode];

/**
 * Class Error Utama untuk seluruh logic bisnis aplikasi.
 */
export class BusinessError extends Error {
  status: StatusCodeType;

  constructor(message: string, status: StatusCodeType = StatusCode.BadRequest) {
    super(message);
    this.name = 'BusinessError';
    this.status = status;
    Object.setPrototypeOf(this, BusinessError.prototype);
  }
}
