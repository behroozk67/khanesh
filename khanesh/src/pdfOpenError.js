// pdf.js can open a document through either workerPort or workerSrc.
// The selected transport alone says nothing about why opening the file failed.
export function pdfOpenErrorCode(error) {
  if (error?.name === "PasswordException") return "password";
  if (error?.name === "InvalidPDFException") return "unreadable";
  if (
    error?.code === "worker" ||
    /setting up fake worker failed|no ["']?globalworkeroptions\.workersrc|worker (?:was destroyed|version|terminated)|api version .*worker version|failed to construct ['"]?worker|failed to fetch dynamically imported module/i.test(error?.message ?? "")
  ) return "worker";
  return "unreadable";
}
