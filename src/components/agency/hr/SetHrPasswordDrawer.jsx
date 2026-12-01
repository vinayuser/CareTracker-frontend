import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { KeyRound } from 'lucide-react';
import Drawer from '../../ui/Drawer';
import PasswordPolicyHint from '../../ui/PasswordPolicyHint';
import { validatePassword, PASSWORD_HINT } from '../../../utils/passwordValidation';
import SubmitButton from '../../ui/SubmitButton';
import { setHrStaffPassword } from '../../../redux/slices/hrStaffSlice';
import useSubmitLock from '../../../hooks/useSubmitLock';

const inputClass =
  'w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20';

export default function SetHrPasswordDrawer({ open, onClose, member, onSuccess }) {
  const dispatch = useDispatch();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [loading, runLocked] = useSubmitLock();

  useEffect(() => {
    if (!open) return;
    setPassword('');
    setConfirmPassword('');
    setErrors({});
  }, [open, member?.id]);

  const validate = () => {
    const next = {};
    if (!password) next.password = 'Password is required';
    else {
      const result = validatePassword(password);
      if (!result.valid) next.password = result.message;
    }
    if (password !== confirmPassword) next.confirmPassword = 'Passwords do not match';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!member?.id || !validate()) return;

    return runLocked(async () => {
      try {
        await dispatch(setHrStaffPassword({ id: member.id, password })).unwrap();
        onSuccess?.();
        onClose();
      } catch {
        // toast in slice
      }
    });
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Update Password"
      width="md"
      footer={(
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="flex-1 rounded-lg border border-gray-200 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <SubmitButton
            type="submit"
            form="set-hr-password-form"
            loading={loading}
            icon={KeyRound}
            className="flex-1 rounded-lg bg-primary py-2.5 text-sm font-medium text-white hover:bg-primary-hover"
          >
            Save Password
          </SubmitButton>
        </div>
      )}
    >
      <form id="set-hr-password-form" onSubmit={handleSubmit} className="space-y-4">
        {member && (
          <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3">
            <p className="font-medium text-gray-900">
              {member.firstName} {member.lastName}
            </p>
            <p className="text-sm text-gray-500">{member.userId || member.email}</p>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-sm font-medium text-gray-700">
            New Password <span className="text-red-500">*</span>
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
            placeholder={PASSWORD_HINT}
            autoComplete="new-password"
          />
          {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password}</p>}
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-gray-700">
            Confirm Password <span className="text-red-500">*</span>
          </label>
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className={inputClass}
            placeholder="Re-enter password"
            autoComplete="new-password"
          />
          {errors.confirmPassword && (
            <p className="mt-1 text-xs text-red-500">{errors.confirmPassword}</p>
          )}
        </div>

        <p className="text-xs text-gray-500">
          Existing sessions for this HR account will be signed out after the password is updated.
        </p>
      </form>
    </Drawer>
  );
}
