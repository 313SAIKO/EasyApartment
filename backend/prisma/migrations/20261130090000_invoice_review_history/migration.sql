BEGIN;

-- Existing invoices start their history at rollout. New ones start at creation.
ALTER TABLE "Invoice" ADD COLUMN "historyStartedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE TABLE "InvoiceReviewEvent" (
    "id" SERIAL PRIMARY KEY,
    "invoiceId" UUID NOT NULL REFERENCES "Invoice"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "actorId" UUID NOT NULL,
    "fromStatus" "PaymentStatus" NOT NULL,
    "toStatus" "PaymentStatus" NOT NULL,
    "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InvoiceReviewEvent_valid_transition" CHECK (
        ("fromStatus" IN ('pending', 'overdue', 'rejected') AND "toStatus" = 'paid_pending_review')
        OR ("fromStatus" = 'paid_pending_review' AND "toStatus" IN ('paid', 'rejected'))
    )
);

CREATE INDEX "InvoiceReviewEvent_invoiceId_id_idx" ON "InvoiceReviewEvent"("invoiceId", "id");

COMMIT;
