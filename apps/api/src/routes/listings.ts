import type { FastifyInstance } from 'fastify';
import { Prisma } from '../../generated/prisma/index.js';
import { listingQuerySchema, listingStatus } from '@talea/shared';
import { getCurrentUser } from '../auth.js';
import { prisma } from '../db.js';
import { notFound } from '../errors.js';
import { toAdminListingDto, toListingDto } from '../services/listings.js';

const ARABIC_CITY_NAMES: Record<string, string> = {
  الرياض: 'Riyadh',
  جدة: 'Jeddah',
  الدمام: 'Dammam',
  الخبر: 'Khobar',
  الظهران: 'Dhahran',
  'مكة المكرمة': 'Makkah',
  مكة: 'Makkah',
  'المدينة المنورة': 'Madinah',
  المدينة: 'Madinah',
  أبها: 'Abha',
  تبوك: 'Tabuk',
  حائل: 'Hail',
  بريدة: 'Buraidah',
  الجبيل: 'Jubail',
  ينبع: 'Yanbu',
  العلا: 'AlUla',
  نيوم: 'NEOM',
  القصيم: 'Qassim',
};

export async function listingRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/listings', async (request) => {
    const query = listingQuerySchema.parse(request.query);
    const user = await getCurrentUser(request);
    const includeArchived = query.includeArchived === true && user?.role === 'admin';

    const where: Prisma.ListingWhereInput = {};
    if (!includeArchived) where.isActive = true;
    if (query.type) where.type = query.type;
    if (query.city) where.city = { contains: query.city, mode: 'insensitive' };
    if (query.q) {
      // The interface is Arabic while seeded cities are stored in English, so an
      // Arabic city name also matches its English spelling.
      const terms = [query.q, ...(ARABIC_CITY_NAMES[query.q.trim()] ? [ARABIC_CITY_NAMES[query.q.trim()]!] : [])];
      where.OR = terms.flatMap((term) => [
        { title: { contains: term, mode: 'insensitive' as const } },
        { organisation: { contains: term, mode: 'insensitive' as const } },
        { description: { contains: term, mode: 'insensitive' as const } },
        { city: { contains: term, mode: 'insensitive' as const } },
      ]);
    }

    const rows = await prisma.listing.findMany({ where });

    let items = rows.map(includeArchived ? toAdminListingDto : toListingDto);
    if (query.deadlineStatus) {
      items = items.filter((item) => listingStatus(item) === query.deadlineStatus);
    }

    if (query.sort === 'recent') {
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } else if (query.sort === 'title') {
      items.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      // Open opportunities first, soonest deadline first; open-ended after dated
      // ones; closed last.
      const rank = (item: (typeof items)[number]) => (listingStatus(item) === 'closed' ? 2 : item.deadline ? 0 : 1);
      items.sort((a, b) => rank(a) - rank(b) || (a.deadline ?? '').localeCompare(b.deadline ?? ''));
    }

    return { items, total: items.length };
  });

  /** Logo stored for an imported organisation. Public, cached for a day. */
  app.get('/api/listings/:id/logo', async (request, reply) => {
    const { id } = request.params as { id: string };
    const row = await prisma.listing.findUnique({
      where: { id },
      select: { logoData: true, logoType: true, isActive: true },
    });
    if (!row?.logoData || !row.logoType) throw notFound('No logo for that listing.');
    return reply
      .header('content-type', row.logoType)
      .header('cache-control', 'public, max-age=86400')
      .header('x-content-type-options', 'nosniff')
      .send(Buffer.from(row.logoData));
  });

  app.get('/api/listings/:id', async (request) => {
    const { id } = request.params as { id: string };
    const user = await getCurrentUser(request);

    const listing = await prisma.listing.findUnique({ where: { id } });
    if (!listing) throw notFound('That listing does not exist.');
    if (!listing.isActive && user?.role !== 'admin') throw notFound('That listing does not exist.');

    return { listing: toListingDto(listing) };
  });
}
