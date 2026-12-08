// Pulls a readable message out of an RTK Query error.
type ApiErrorLike = { data?: { errorMessage?: string; message?: string } };

export const apiErrorMessage = (err: unknown, fallback: string) => {
  const data = (err as ApiErrorLike)?.data;
  return data?.errorMessage || data?.message || fallback;
};
