import { scanService } from './scanService';
import { adaptScanResponse, getScanField } from './scanAdapter';

export async function loadHistoryPage(page) {
  try {
    const { data } = await scanService.getScans({ page, limit: 10 });
    if (!Array.isArray(data?.data) || !Number.isInteger(data.totalPages) || !Number.isInteger(data.totalCount)) {
      throw new Error('Unexpected scan history response.');
    }
    const rows = data.data.map(scan => {
      const { scanId, fields, images, category, overallStatus, signoff } = adaptScanResponse(scan);
      const name = scan.productId?.name || getScanField(fields, 'genericName').value || 'Product unavailable';
      return {
        scanId, name, category, overallStatus,
        declarationsRead: signoff?.allDeclarationsRead === true,
        createdAt: scan.createdAt, imageThumb: images[0]?.url,
      };
    });
    return { rows, totalPages: data.totalPages, totalCount: data.totalCount };
  } catch (error) {
    return { error: error?.message || 'Failed to load scan history.' };
  }
}
