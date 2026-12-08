import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import Customer from '../models/Customer.js';

function publicCustomer(customer) {
  return {
    id: customer._id,
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    role: customer.role,
  };
}

export async function register(request, response) {
  const { name, email, password, phone = '' } = request.body;
  if (typeof name !== 'string' || name.trim().length < 2 || typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || typeof password !== 'string' || password.length < 8) {
    return response.status(400).json({ success: false, message: 'Provide a name, valid email, and password with at least 8 characters.' });
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const customer = await Customer.create({ name: name.trim(), email: email.trim().toLowerCase(), password: hashedPassword, phone });
  return response.status(201).json({ success: true, data: { customer: publicCustomer(customer) } });
}

export async function login(request, response) {
  const email = typeof request.body.email === 'string' ? request.body.email.trim().toLowerCase() : '';
  const password = request.body.password;
  const customer = await Customer.findOne({ email }).select('+password');
  const matches = customer && typeof password === 'string' && await bcrypt.compare(password, customer.password);

  if (!matches) {
    return response.status(401).json({ success: false, message: 'Email or password is incorrect.' });
  }

  const token = jwt.sign(
    { id: customer._id.toString(), role: customer.role },
    process.env.JWT_SECRET,
    { expiresIn: '1h' },
  );
  return response.status(200).json({ success: true, data: { token, customer: publicCustomer(customer) } });
}
