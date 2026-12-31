import test from "node:test";
import assert from "node:assert/strict";
import { pdfOpenErrorCode } from "./pdfOpenError.js";

test("PDF file errors keep their own messages when pdf.js manages the worker", () => {
  assert.equal(pdfOpenErrorCode({ name: "PasswordException", message: "No password given" }), "password");
  assert.equal(pdfOpenErrorCode({ name: "InvalidPDFException", message: "Invalid PDF structure" }), "unreadable");
  assert.equal(pdfOpenErrorCode(new Error("Bad XRef entry")), "unreadable");
});

test("PDF worker setup and version failures are distinct from a damaged document", () => {
  for (const message of [
    "Setting up fake worker failed: Failed to load module script",
    'No "GlobalWorkerOptions.workerSrc" specified.',
    'The API version "6" does not match the Worker version "5".',
    "Failed to construct 'Worker': Script cannot be accessed",
  ]) {
    assert.equal(pdfOpenErrorCode(new Error(message)), "worker", message);
  }
});
