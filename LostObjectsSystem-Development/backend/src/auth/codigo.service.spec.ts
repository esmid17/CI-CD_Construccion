import { ConfigService } from '@nestjs/config';
import { CodigoService } from './codigo.service';

describe('CodigoService', () => {
  const service = new CodigoService({
    getOrThrow: () => 'pepper-solo-para-pruebas-seguro',
  } as ConfigService);

  it('genera códigos de seis dígitos, incluso con ceros iniciales', () => {
    expect(service.generar()).toMatch(/^\d{6}$/);
  });

  it('almacena un HMAC y compara el código sin aceptar formatos inválidos', () => {
    const resumen = service.resumen('012345');

    expect(resumen).toMatch(/^[a-f0-9]{64}$/);
    expect(resumen).not.toContain('012345');
    expect(service.coincide('012345', resumen)).toBe(true);
    expect(service.coincide('999999', resumen)).toBe(false);
    expect(service.coincide('12345', resumen)).toBe(false);
    expect(service.coincide('012345', 'malformado')).toBe(false);
  });
});
