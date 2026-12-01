import { getPasswordChecks, PASSWORD_HINT } from '../../utils/passwordValidation';

const RULES = [
  { key: 'length', label: 'At least 8 characters' },
  { key: 'uppercase', label: 'One uppercase letter' },
  { key: 'lowercase', label: 'One lowercase letter' },
  { key: 'number', label: 'One number' },
  { key: 'special', label: 'One special character' },
];

export default function PasswordPolicyHint({ password = '', className = '' }) {
  const checks = getPasswordChecks(password);
  const showChecklist = Boolean(password);

  return (
    <div className={className}>
      <p className="text-xs text-gray-500">{PASSWORD_HINT}</p>
      {showChecklist ? (
        <ul className="mt-2 space-y-1">
          {RULES.map((rule) => {
            const ok = checks[rule.key];
            return (
              <li
                key={rule.key}
                className={`text-xs ${ok ? 'text-emerald-600' : 'text-gray-400'}`}
              >
                {ok ? '✓' : '○'} {rule.label}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
