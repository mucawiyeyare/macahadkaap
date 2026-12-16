import crypto from 'crypto';
import { getNextSequence } from '../models/Counter.js';

export const generateStudentId = async () => {
  const year = new Date().getFullYear();
  const seq = await getNextSequence(`student_${year}`);
  return `MK-${year}-${String(seq).padStart(4, '0')}`;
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
  return `MK-CERT-${year}-${String(seq).padStart(4, '0')}`;
};

export const generateVerificationCode = () => {
  const year = new Date().getFullYear();
  const token = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `MK-${year}-${token}`;
};
