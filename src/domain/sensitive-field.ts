const SENSITIVE_FIELD_MARKERS =
  /password|passwd|passcode|passphrase|otp|one.?time|token|secret|api.?key|access.?key|credit.?card|debit.?card|card.?number|card.?no|cc.?number|cc.?csc|payment|billing|cvv|cvc|iban|ssn|social.?security|account.?number|routing.?number|recovery|verification.?code|security.?code|pin.?code|رمز|گذرواژه|کلمه.?عبور|کد.?تایید|کد.?تأیید|یک.?بار.?مصرف|توکن|کلید.?خصوصی|شماره.?کارت|شماره.?شبا|شماره.?حساب|کد.?ملی|کد.?امنیتی|رمز.?پویا/i;

export function isSensitiveField(metadata: string): boolean {
  return SENSITIVE_FIELD_MARKERS.test(metadata);
}
