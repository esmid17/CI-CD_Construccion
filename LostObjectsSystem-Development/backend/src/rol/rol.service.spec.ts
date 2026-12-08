import { jest, describe, beforeEach, it, expect } from '@jest/globals';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CreateRolDto } from './dto/create-rol.dto';
import { UpdateRolDto } from './dto/update-rol.dto';
import { Rol } from './entities/rol.entity';
import { RolService } from './rol.service';

describe('RolService', () => {
  let service: RolService;

  let repo: {
    create: jest.Mock<(dto: CreateRolDto) => Rol>;
    save: jest.Mock<(rol: Rol) => Promise<Rol>>;
    find: jest.Mock<() => Promise<Rol[]>>;
    findOneBy: jest.Mock<(id: { id_rol: string }) => Promise<Rol | null>>;
    remove: jest.Mock<(rol: Rol) => Promise<Rol>>;
  };

  const ejemplo = (): Rol => ({
    id_rol: '550e8400-e29b-41d4-a716-446655440000',
    nombre: 'Administrador',
    descripcion: 'Rol con acceso de administración',
    estado: true,
    usuarioRoles: undefined,
  });

  beforeEach(async () => {
    repo = {
      create: jest.fn(() => ejemplo()),
      save: jest.fn((rol: Rol) => Promise.resolve(rol)),
      find: jest.fn(() => Promise.resolve([ejemplo()])),
      findOneBy: jest.fn(),
      remove: jest.fn((rol: Rol) => Promise.resolve(rol)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RolService,
        {
          provide: getRepositoryToken(Rol),
          useValue: repo,
        },
      ],
    }).compile();

    service = module.get<RolService>(RolService);
  });

  it('C01: crea y guarda un rol', async () => {
    const rol = ejemplo();
    const dto: CreateRolDto = {
      nombre: rol.nombre,
      descripcion: rol.descripcion,
    };
    repo.create.mockReturnValue(rol);
    repo.save.mockResolvedValue(rol);

    const resultado = await service.create(dto);

    expect(repo.create).toHaveBeenCalledWith(dto);
    expect(repo.save).toHaveBeenCalledWith(rol);
    expect(resultado).toEqual(rol);
  });

  it('C02: rechaza crear un rol con nombre duplicado', async () => {
    const dto: CreateRolDto = { nombre: 'Administrador' };
    repo.save.mockRejectedValue({ code: '23505' });

    await expect(service.create(dto)).rejects.toThrow(BadRequestException);
    expect(repo.create).toHaveBeenCalledWith(dto);
  });

  it('C03: obtiene todos los roles', async () => {
    const roles = [ejemplo()];
    repo.find.mockResolvedValue(roles);

    const resultado = await service.findAll();

    expect(repo.find).toHaveBeenCalledTimes(1);
    expect(resultado).toEqual(roles);
  });

  it('C04: obtiene un rol existente por su ID', async () => {
    const rol = ejemplo();
    repo.findOneBy.mockResolvedValue(rol);

    const resultado = await service.findOne(rol.id_rol);

    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: rol.id_rol });
    expect(resultado).toEqual(rol);
  });

  it('C05: rechaza buscar un rol inexistente', async () => {
    const id = ejemplo().id_rol;
    repo.findOneBy.mockResolvedValue(null);

    await expect(service.findOne(id)).rejects.toThrow(NotFoundException);
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: id });
  });

  it('C06: actualiza un rol existente', async () => {
    const rol = ejemplo();
    const dto: UpdateRolDto = { nombre: 'Editor', estado: false };
    const rolActualizado = { ...rol, ...dto };
    repo.findOneBy.mockResolvedValue(rol);
    repo.save.mockResolvedValue(rolActualizado);

    const resultado = await service.update(rol.id_rol, dto);

    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: rol.id_rol });
    expect(repo.save).toHaveBeenCalledWith(rolActualizado);
    expect(resultado).toEqual(rolActualizado);
  });

  it('C07: rechaza actualizar un rol inexistente', async () => {
    const id = ejemplo().id_rol;
    const dto: UpdateRolDto = { nombre: 'Editor' };
    repo.findOneBy.mockResolvedValue(null);

    await expect(service.update(id, dto)).rejects.toThrow(NotFoundException);
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: id });
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('C08: rechaza actualizar un rol con un nombre duplicado', async () => {
    const rol = ejemplo();
    const dto: UpdateRolDto = { nombre: 'Editor' };
    repo.findOneBy.mockResolvedValue(rol);
    repo.save.mockRejectedValue({ code: '23505' });

    await expect(service.update(rol.id_rol, dto)).rejects.toThrow(BadRequestException);
    expect(repo.save).toHaveBeenCalledWith({ ...rol, ...dto });
  });

  it('C09: elimina un rol existente', async () => {
    const rol = ejemplo();
    repo.findOneBy.mockResolvedValue(rol);

    const resultado = await service.remove(rol.id_rol);

    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: rol.id_rol });
    expect(repo.remove).toHaveBeenCalledWith(rol);
    expect(resultado).toEqual({
      mensaje: `Rol ${rol.id_rol} eliminado correctamente`,
    });
  });

  it('C10: rechaza eliminar un rol inexistente', async () => {
    const id = ejemplo().id_rol;
    repo.findOneBy.mockResolvedValue(null);

    await expect(service.remove(id)).rejects.toThrow(NotFoundException);
    expect(repo.findOneBy).toHaveBeenCalledWith({ id_rol: id });
    expect(repo.remove).not.toHaveBeenCalled();
  });

});
