// src/infrastructure/plugins/business-error.ts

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

  /** 408 Request Timeout: Server kehabisan waktu menunggu request dari client */
  RequestTimeout: 408,

  /** 409 Conflict: Bentrokan data di DB (misal: email yang didaftarkan sudah dipakai) */
  Conflict: 409,

  /** 413 Payload Too Large: Request body melebihi batas ukuran yang diizinkan server */
  PayloadTooLarge: 413,

  /** 415 Unsupported Media Type: Format body tidak didukung (misal kirim XML padahal JSON) */
  UnsupportedMediaType: 415,

  /** 422 Unprocessable Entity: Sintaks benar tapi melanggar aturan/syarat bisnis aplikasi */
  UnprocessableEntity: 422,

  /** 429 Too Many Requests: User melakukan spamming request / terkena rate limit */
  TooManyRequests: 429,

  /** 500 Internal Server Error: Terjadi crash/error fatal pada sistem server */
  InternalServerError: 500,

  /** 501 Not Implemented: Fitur/endpoint belum diimplementasikan server */
  NotImplemented: 501,

  /** 502 Bad Gateway: Server menerima respons tidak valid dari upstream server */
  BadGateway: 502,

  /** 503 Service Unavailable: Server sedang sibuk/maintenance, belum bisa melayani */
  ServiceUnavailable: 503,

  /** 504 Gateway Timeout: Server upstream tidak merespons tepat waktu */
  GatewayTimeout: 504,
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
