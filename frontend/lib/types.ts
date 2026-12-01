// Shapes returned by the Spring services (amounts arrive as JSON numbers, timestamps as zone-less local date-times).
export type AccountType = "SAVINGS" | "CURRENT" | "FIXED_DEPOSIT";
export type AccountStatus = "ACTIVE" | "BLOCKED" | "CLOSED" | string;

export interface Account {
  id: string;
  accountNumber: string;
  accountHolderName: string;
  email: string;
  phone: string;
  accountType: AccountType;
  status: AccountStatus;
  balance: number;
  dailyInterestLimit: number | null;
  createdAt: string | null;
}

export type TransactionStatus = "PENDING" | "PROCESSING" | "PENDING_VERIFICATION" | "COMPLETED" | "FAILED" | "FLAGGED";

export interface Transaction {
  id: string;
  senderAccountNumber: string;
  receiverAccountNumber: string;
  amount: number;
  type: string;
  status: TransactionStatus;
  description: string | null;
  failureReason: string | null;
  referenceNumber: string | null;
  createdAt: string | null;
  completedAt: string | null;
}

export type PaymentStatus = "CREATED" | "PENDING" | "COMPLETED" | "FAILED" | "REFUNDED";

export interface Payment {
  id: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  accountNumber: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  description: string | null;
  failureReason: string | null;
  createdAt: string | null;
}

export interface PaymentOrder {
  paymentId: string;
  razorpayOrderId: string;
  amount: number;
  currency: string;
  status: string;
  razorpayKeyId: string;
}

export interface CreateAccountInput {
  accountHolderName: string;
  email: string;
  phone: string;
  accountType: AccountType;
  initialDeposit: number;
}

export interface TransferInput {
  senderAccountNumber: string;
  receiverAccountNumber: string;
  amount: number;
  description: string;
}
