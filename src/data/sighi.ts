import rawDataset from './sighi.sv.json'
import type { SighiDataset } from '../types/histamineItem'
import { validateSighiDataset } from './validateSighiDataset'

const emptyDataset: SighiDataset = {
  schemaVersion: 1,
  language: 'sv',
  source: {
    organization: 'SIGHI',
    documentDate: '2024-08-29',
  },
  items: [],
}

export class SighiDatasetUnavailableError extends Error {
  constructor() {
    super('Det bundlade SIGHI-datasetet kunde inte valideras.')
    this.name = 'SighiDatasetUnavailableError'
  }
}

/** Källgenererad data. Använd inte manuellt redigerade kopior i frontendkoden. */
export const sighiDatasetValidation = validateSighiDataset(rawDataset)
export const sighiDataset = sighiDatasetValidation.valid
  ? sighiDatasetValidation.dataset
  : emptyDataset

export function assertSighiDatasetAvailable(): void {
  if (!sighiDatasetValidation.valid) throw new SighiDatasetUnavailableError()
}
