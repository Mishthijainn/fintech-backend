"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PaymentState = exports.PaymentStateMachine = void 0;
exports.PaymentStateMachine = {
    'CREATED': ['PENDING', 'SUCCESS', 'FAILED'], // Init -> Gateway processing or Direct Success
    'PENDING': ['SUCCESS', 'FAILED'], // Gateway Result
    'SUCCESS': ['REFUNDED'], // Post-payment actions
    'FAILED': [], // Terminal
    'REFUNDED': [] // Terminal
};
class PaymentState {
    static canTransition(current, next) {
        const allowed = exports.PaymentStateMachine[current];
        return allowed.includes(next);
    }
}
exports.PaymentState = PaymentState;
