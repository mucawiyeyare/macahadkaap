import { useAuth } from './context/AuthContext';

/** The signed-in user's institute, for headings and printed documents. */
export function useInstitute() {
  const institute = useAuth().user?.institute;
  return { name: institute?.name || 'Institute', arabicName: institute?.arabicName || '', code: institute?.code || '' };
}
