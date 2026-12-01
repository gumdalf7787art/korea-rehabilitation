"use client";

export default function PrintReceipt({ label = "인쇄 및 PDF 저장" }) {
  async function print(event) {
    const seal = event.currentTarget.closest("dialog, article")?.querySelector(".paymentReceiptIssuer img");
    if (seal) await seal.decode().catch(() => {});
    window.print();
  }
  return <button type="button" onClick={print}>{label}</button>;
}
