import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateUserDto } from '../create-user.dto.js';

describe('CreateUserDto', () => {
  const valid = {
    name: ' Ada Lovelace ',
    email: ' Ada@Example.com ',
    password: 'SecurePass1!',
  };

  async function validateDto(payload: Record<string, unknown>) {
    const dto = plainToInstance(CreateUserDto, payload);
    return { dto, errors: await validate(dto) };
  }

  it('aceita payload válido e normaliza name/email', async () => {
    const { dto, errors } = await validateDto(valid);
    expect(errors).toHaveLength(0);
    expect(dto.name).toBe('Ada Lovelace');
    expect(dto.email).toBe('ada@example.com');
  });

  it('rejeita e-mail inválido', async () => {
    const { errors } = await validateDto({ ...valid, email: 'not-an-email' });
    expect(errors.some((error) => error.property === 'email')).toBe(true);
  });

  it('rejeita senha fraca', async () => {
    const { errors } = await validateDto({ ...valid, password: 'short' });
    expect(errors.some((error) => error.property === 'password')).toBe(true);
  });

  it('rejeita senha sem caractere especial', async () => {
    const { errors } = await validateDto({
      ...valid,
      password: 'SecurePass12',
    });
    expect(errors.some((error) => error.property === 'password')).toBe(true);
  });
});
