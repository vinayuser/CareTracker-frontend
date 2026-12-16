import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { ArrowLeft, ArrowRight, ClipboardList, Save } from 'lucide-react';
import ClientIntakeStepper from '../../../components/agency/clients/ClientIntakeStepper';
import { ClientIntakeStepOne, ClientIntakeStepTwo } from '../../../components/agency/clients/ClientIntakeSteps';
import SubmitButton from '../../../components/ui/SubmitButton';
import { addClient, fetchClient, updateClient } from '../../../redux/slices/clientsSlice';
import { EMPTY_CLIENT_FORM, clientToForm } from '../../../utils/clientForm';
import {
  sanitizeClientField,
  validateClientForm,
  validateClientStepOne,
} from '../../../utils/clientFormValidation';
import { ROUTES } from '../../../routes/routes';
import useSubmitLock from '../../../hooks/useSubmitLock';
import useScrollToTopOnChange from '../../../hooks/useScrollToTopOnChange';

export default function ClientIntake() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const [step, setStep] = useState(1);
  const [form, setForm] = useState(EMPTY_CLIENT_FORM);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(isEdit);
  const [submitting, runLocked] = useSubmitLock();

  useScrollToTopOnChange(step);

  useEffect(() => {
    if (!isEdit) {
      setForm({ ...EMPTY_CLIENT_FORM });
      setStep(1);
      setLoading(false);
      return;
    }

    setLoading(true);
    dispatch(fetchClient(id))
      .unwrap()
      .then((client) => {
        setForm(clientToForm(client));
        setStep(1);
      })
      .catch(() => navigate(ROUTES.AGENCY_CLIENTS))
      .finally(() => setLoading(false));
  }, [dispatch, id, isEdit, navigate]);

  const onChange = (field, value) => {
    const nextValue = sanitizeClientField(field, value);
    setForm((prev) => ({ ...prev, [field]: nextValue }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const onPatch = (partial = {}) => {
    setForm((prev) => {
      const next = { ...prev };
      Object.entries(partial).forEach(([field, value]) => {
        next[field] = sanitizeClientField(field, value);
      });
      return next;
    });
    setErrors((prev) => {
      const next = { ...prev };
      Object.keys(partial).forEach((field) => {
        delete next[field];
      });
      return next;
    });
  };

  const handleNext = () => {
    const stepErrors = validateClientStepOne(form);
    if (Object.keys(stepErrors).length > 0) {
      setErrors(stepErrors);
      return;
    }
    setErrors({});
    setStep(2);
  };

  const handleSubmit = () => runLocked(async () => {
    const formErrors = validateClientForm(form);
    if (Object.keys(formErrors).length > 0) {
      setErrors(formErrors);
      if (formErrors.firstName || formErrors.lastName || formErrors.email || formErrors.zipCode
        || formErrors.phone || formErrors.phoneHome || formErrors.ssnLast4
        || formErrors.emergencyContactPhone || formErrors.physicianPhone || formErrors.pharmacyPhone) {
        setStep(1);
      }
      return;
    }
    try {
      if (isEdit) {
        await dispatch(updateClient({ id, payload: form })).unwrap();
      } else {
        await dispatch(addClient(form)).unwrap();
      }
      navigate(ROUTES.AGENCY_CLIENTS);
    } catch {
      // toast in slice
    }
  });

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <p className="text-sm text-gray-500">Loading intake form...</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            to={ROUTES.AGENCY_CLIENTS}
            className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-gray-500 hover:text-primary"
          >
            <ArrowLeft size={16} />
            Back to Clients
          </Link>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ClipboardList size={22} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                {isEdit ? 'Edit Client Intake' : 'New Client Intake'}
              </h1>
              <p className="mt-0.5 text-sm text-gray-500">
                {isEdit ? 'Update client profile and intake details' : 'Register a new client with the full intake form'}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-8">
        <ClientIntakeStepper currentStep={step} />

        {step === 1 ? (
          <ClientIntakeStepOne form={form} onChange={onChange} onPatch={onPatch} errors={errors} />
        ) : (
          <ClientIntakeStepTwo form={form} onChange={onChange} onPatch={onPatch} errors={errors} />
        )}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-6">
          <div>
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-xl border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50"
              >
                Back
              </button>
            ) : (
              <Link
                to={ROUTES.AGENCY_CLIENTS}
                className="inline-block rounded-xl border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50"
              >
                Cancel
              </Link>
            )}
          </div>
          <div>
            {step < 2 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-hover"
              >
                Next: Care & Authorization
                <ArrowRight size={16} />
              </button>
            ) : (
              <SubmitButton
                loading={submitting}
                onClick={handleSubmit}
                icon={Save}
                loadingLabel="Saving..."
                className="rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-hover"
              >
                {isEdit ? 'Save Changes' : 'Submit Intake'}
              </SubmitButton>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
