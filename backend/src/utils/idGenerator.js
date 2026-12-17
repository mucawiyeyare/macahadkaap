import crypto from 'crypto';
import { getNextSequence } from '../models/Counter.js';
import { getTenant } from '../tenant/context.js';

const prefix = () => getTenant()?.institute?.code || 'MK';

export const generateStudentId = async () => {
  const year = new Date().getFullYear();
  const seq = await getNextSequence(`student_${year}`);
  return `${prefix()}-${year}-${String(seq).padStart(4, '0')}`;
};

export const generateTeacherId = async () => {
  const year = new Date().getFullYear();
  const seq = await getNextSequence(`teacher_${year}`);
  return `TCH-${year}-${String(seq).padStart(4, '0')}`;
};

export const generateReceiptNumber = async () => {
  const year = new Date().getFullYear();
  const seq = await getNextSequence(`receipt_${year}`);
  return `RCP-${year}-${String(seq).padStart(4, '0')}`;
};

export const generateCertificateNumber = async () => {
  const year = new Date().getFullYear();
  const seq = await getNextSequence(`certificate_${year}`);
  return `${prefix()}-CERT-${year}-${String(seq).padStart(4, '0')}`;
};

export const generateVerificationCode = () => {
  const year = new Date().getFullYear();
  const token = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix()}-${year}-${token}`;
};
