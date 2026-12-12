import 'reflect-metadata';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {BadRequestError} from 'routing-controllers';
import {ChemicalService} from '../services/ChemicalService.js';
import {IChemical} from '#root/shared/interfaces/models.js';
import {IChemicalRepository} from '#root/shared/database/interfaces/IChemicalRepository.js';

const mockChemical: IChemical = {
  _id: '664f1a2b3c4d5e6f7a8b9c0d',
  name: 'Glyphosate',
  status: 'Restricted',
  createdBy: '664f000000000000000000001',
  createdAt: new Date('2024-01-01'),
  updatedAt: new Date('2024-01-01'),
};

const mockPaginatedResult = {
  chemicals: [mockChemical],
  totalCount: 1,
  totalPages: 1,
};

const mockRepository = {
  createChemical: vi.fn<IChemicalRepository['createChemical']>(),
  getAllChemicals: vi.fn<IChemicalRepository['getAllChemicals']>(),
  getChemicalById: vi.fn<IChemicalRepository['getChemicalById']>(),
  updateChemical: vi.fn<IChemicalRepository['updateChemical']>(),
  deleteChemical: vi.fn<IChemicalRepository['deleteChemical']>(),
  findByName: vi.fn<IChemicalRepository['findByName']>(),
} satisfies IChemicalRepository;

describe('ChemicalService', () => {
  let service: ChemicalService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new ChemicalService(mockRepository);
  });

  describe('createChemical', () => {
    const data = {name: 'Glyphosate', status: 'Restricted' as const};
    const createdBy = '664f000000000000000000001';

    it('passes the name, status, and creator to the repository', async () => {
      mockRepository.createChemical.mockResolvedValue(mockChemical);

      const result = await service.createChemical(data, createdBy);

      expect(mockRepository.createChemical).toHaveBeenCalledWith(
        data.name,
        data.status,
        createdBy,
      );
      expect(result).toBe(mockChemical);
    });

    it('propagates a duplicate-name BadRequestError', async () => {
      const conflict = new BadRequestError('Chemical already exists.');
      mockRepository.createChemical.mockRejectedValue(conflict);

      await expect(service.createChemical(data, createdBy)).rejects.toBe(conflict);
    });

    it('propagates repository errors', async () => {
      const dbError = new Error('DB connection lost');
      mockRepository.createChemical.mockRejectedValue(dbError);

      await expect(service.createChemical(data, createdBy)).rejects.toBe(dbError);
    });
  });

  describe('getAllChemicals', () => {
    it('passes query parameters and returns the paginated result', async () => {
      const query = {
        search: 'glyphosate',
        sort: 'name_asc' as const,
        page: 2,
        limit: 10,
      };
      mockRepository.getAllChemicals.mockResolvedValue(mockPaginatedResult);

      const result = await service.getAllChemicals(query);

      expect(mockRepository.getAllChemicals).toHaveBeenCalledWith(query);
      expect(result).toBe(mockPaginatedResult);
    });

    it('delegates undefined when called without a query', async () => {
      mockRepository.getAllChemicals.mockResolvedValue(mockPaginatedResult);

      const result = await service.getAllChemicals();

      expect(mockRepository.getAllChemicals).toHaveBeenCalledWith(undefined);
      expect(result).toBe(mockPaginatedResult);
    });

    it('returns an empty paginated result', async () => {
      const emptyResult = {chemicals: [], totalCount: 0, totalPages: 0};
      mockRepository.getAllChemicals.mockResolvedValue(emptyResult);

      const result = await service.getAllChemicals();

      expect(result).toEqual(emptyResult);
    });

    it('propagates repository errors', async () => {
      const dbError = new Error('Query failed');
      mockRepository.getAllChemicals.mockRejectedValue(dbError);

      await expect(service.getAllChemicals()).rejects.toBe(dbError);
    });
  });

  describe('getChemicalById', () => {
    const chemicalId = '664f1a2b3c4d5e6f7a8b9c0d';

    it('returns the chemical when found', async () => {
      mockRepository.getChemicalById.mockResolvedValue(mockChemical);

      const result = await service.getChemicalById(chemicalId);

      expect(mockRepository.getChemicalById).toHaveBeenCalledWith(chemicalId);
      expect(result).toBe(mockChemical);
    });

    it('returns null when the chemical does not exist', async () => {
      mockRepository.getChemicalById.mockResolvedValue(null);

      const result = await service.getChemicalById(chemicalId);

      expect(result).toBeNull();
    });

    it('propagates repository errors', async () => {
      const dbError = new Error('Retrieval failed');
      mockRepository.getChemicalById.mockRejectedValue(dbError);

      await expect(service.getChemicalById(chemicalId)).rejects.toBe(dbError);
    });
  });

  describe('updateChemical', () => {
    const chemicalId = '664f1a2b3c4d5e6f7a8b9c0d';
    const updatedBy = '664f000000000000000000002';

    it('passes all update fields and the updater to the repository', async () => {
      const updates = {name: 'Updated Glyphosate', status: 'Banned' as const};
      const updatedChemical = {...mockChemical, ...updates};
      mockRepository.updateChemical.mockResolvedValue(updatedChemical);

      const result = await service.updateChemical(chemicalId, updates, updatedBy);

      expect(mockRepository.updateChemical).toHaveBeenCalledWith(
        chemicalId,
        updates,
        updatedBy,
      );
      expect(result).toBe(updatedChemical);
    });

    it('supports updating only the status', async () => {
      const updates = {status: 'Banned' as const};
      mockRepository.updateChemical.mockResolvedValue({
        ...mockChemical,
        ...updates,
      });

      await service.updateChemical(chemicalId, updates, updatedBy);

      expect(mockRepository.updateChemical).toHaveBeenCalledWith(
        chemicalId,
        updates,
        updatedBy,
      );
    });

    it('supports updating only the name', async () => {
      const updates = {name: 'Updated Glyphosate'};
      mockRepository.updateChemical.mockResolvedValue({
        ...mockChemical,
        ...updates,
      });

      await service.updateChemical(chemicalId, updates, updatedBy);

      expect(mockRepository.updateChemical).toHaveBeenCalledWith(
        chemicalId,
        updates,
        updatedBy,
      );
    });

    it('returns null when the chemical does not exist', async () => {
      mockRepository.updateChemical.mockResolvedValue(null);

      const result = await service.updateChemical(
        chemicalId,
        {status: 'Banned'},
        updatedBy,
      );

      expect(result).toBeNull();
    });

    it('propagates a duplicate-name BadRequestError', async () => {
      const conflict = new BadRequestError('Chemical already exists.');
      mockRepository.updateChemical.mockRejectedValue(conflict);

      await expect(
        service.updateChemical(chemicalId, {name: 'Existing chemical'}, updatedBy),
      ).rejects.toBe(conflict);
    });

    it('propagates repository errors', async () => {
      const dbError = new Error('Update failed');
      mockRepository.updateChemical.mockRejectedValue(dbError);

      await expect(
        service.updateChemical(chemicalId, {status: 'Banned'}, updatedBy),
      ).rejects.toBe(dbError);
    });
  });

  describe('deleteChemical', () => {
    const chemicalId = '664f1a2b3c4d5e6f7a8b9c0d';

    it('delegates the id and returns true when deletion succeeds', async () => {
      mockRepository.deleteChemical.mockResolvedValue(true);

      const result = await service.deleteChemical(chemicalId);

      expect(mockRepository.deleteChemical).toHaveBeenCalledWith(chemicalId);
      expect(result).toBe(true);
    });

    it('returns false when no chemical was deleted', async () => {
      mockRepository.deleteChemical.mockResolvedValue(false);

      const result = await service.deleteChemical(chemicalId);

      expect(result).toBe(false);
    });

    it('propagates repository errors', async () => {
      const dbError = new Error('Deletion failed');
      mockRepository.deleteChemical.mockRejectedValue(dbError);

      await expect(service.deleteChemical(chemicalId)).rejects.toBe(dbError);
    });
  });
});
