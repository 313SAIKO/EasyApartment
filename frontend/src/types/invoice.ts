export interface InvoiceReviewHistory {
  historyStartedAt: string;
  reviewEvents: {
    id: number;
    actorId: string;
    fromStatus: "pending" | "overdue" | "rejected" | "paid_pending_review";
    toStatus: "paid_pending_review" | "rejected" | "paid";
    recordedAt: string;
  }[];
}
