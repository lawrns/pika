/** Sessions live in httpOnly cookies. Browser storage adapters are forbidden. */
export function browserAuthForbidden(): never {
  throw new Error("Cookie session only; browser storage adapters are forbidden");
}
