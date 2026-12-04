import { Types } from 'mongoose';
import { AuthenticationEventModel } from './authentication-event.model.js';

export type AuthenticationEventType =
  | 'login_success'
  | 'login_failure'
  | 'account_locked'
  | 'logout'
  | 'session_revoked'
  | 'password_changed'
  | 'credential_disabled'
  | 'credential_verification_issued'
  | 'credential_verified'
  | 'credential_activated'
  | 'credential_verification_failed'
  | 'suspicious_activity';

export type AuthenticationEventOutcome =
  | 'success'
  | 'failure'
  | 'blocked';

export interface RecordAuthenticationEventInput {
  personId?: string;
  credentialId?: string;
  eventType: AuthenticationEventType;
  outcome: AuthenticationEventOutcome;
  ipAddress?: string;
  userAgent?: string;
  details?: string;
}

export async function recordAuthenticationEvent(
  input: RecordAuthenticationEventInput
): Promise<void> {
  const personId = input.personId
    ? new Types.ObjectId(input.personId)
    : undefined;

  const credentialId = input.credentialId
    ? new Types.ObjectId(input.credentialId)
    : undefined;

  await AuthenticationEventModel.create({
    personId,
    credentialId,
    eventType: input.eventType,
    outcome: input.outcome,
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
    details: input.details
  });
}
