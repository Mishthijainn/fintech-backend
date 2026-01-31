export type PaymentStatus = 'CREATED' | 'PENDING' | 'SUCCESS' | 'FAILED' | 'REFUNDED';

export const PaymentStateMachine: Record<PaymentStatus, PaymentStatus[]> = {
    'CREATED': ['PENDING', 'SUCCESS', 'FAILED'], // Init -> Gateway processing or Direct Success
    'PENDING': ['SUCCESS', 'FAILED'], // Gateway Result
    'SUCCESS': ['REFUNDED'],          // Post-payment actions
    'FAILED': [],                     // Terminal
    'REFUNDED': []                    // Terminal
};

export class PaymentState {
    static canTransition(current: PaymentStatus, next: PaymentStatus): boolean {
        const allowed = PaymentStateMachine[current];
        return allowed.includes(next);
    }
}
