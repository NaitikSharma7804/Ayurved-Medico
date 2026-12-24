import { Injectable, NotFoundException } from '@nestjs/common';
import type { ContentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';

@Injectable()
export class CmsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async getPublishedPage(slug: string) {
    const page = await this.prisma.page.findFirst({
      where: { slug, status: 'PUBLISHED' },
    });
    if (!page) throw new NotFoundException('Page not found');
    return page;
  }

  listDepartments() {
    return this.prisma.department.findMany({ orderBy: { nameEn: 'asc' } });
  }

  listFaculty() {
    return this.prisma.doctorProfile.findMany({
      select: {
        id: true,
        qualification: true,
        experienceYears: true,
        teacherCode: true,
        photoUrl: true,
        bioEn: true,
        bioHi: true,
        isVerifiedByAdmin: true,
        user: { select: { fullName: true } },
        department: { select: { nameEn: true, nameHi: true, slug: true } },
      },
      orderBy: { experienceYears: 'desc' },
    });
  }

  listNotices(category?: string) {
    return this.prisma.notice.findMany({
      where: { status: 'PUBLISHED', ...(category ? { category } : {}) },
      orderBy: { publishedAt: 'desc' },
      take: 50,
    });
  }

  async search(q: string) {
    const term = q.trim();
    if (term.length < 2) return { pages: [], notices: [], departments: [], products: [] };
    const [pages, notices, departments, products] = await Promise.all([
      this.prisma.page.findMany({
        where: {
          status: 'PUBLISHED',
          OR: [
            { titleEn: { contains: term, mode: 'insensitive' } },
            { bodyEn: { contains: term, mode: 'insensitive' } },
          ],
        },
        select: { slug: true, titleEn: true, titleHi: true, summaryEn: true },
        take: 10,
      }),
      this.prisma.notice.findMany({
        where: {
          status: 'PUBLISHED',
          OR: [
            { titleEn: { contains: term, mode: 'insensitive' } },
            { bodyEn: { contains: term, mode: 'insensitive' } },
          ],
        },
        select: { slug: true, category: true, titleEn: true, titleHi: true },
        take: 10,
      }),
      this.prisma.department.findMany({
        where: { nameEn: { contains: term, mode: 'insensitive' } },
        select: { slug: true, nameEn: true, nameHi: true },
        take: 10,
      }),
      this.prisma.product.findMany({
        where: {
          isPublished: true,
          copyApprovedByPharmacist: true,
          nameEn: { contains: term, mode: 'insensitive' },
        },
        select: { slug: true, nameEn: true, nameHi: true, sellingPricePaise: true },
        take: 10,
      }),
    ]);
    return { pages, notices, departments, products };
  }

  createEnquiry(data: {
    fullName: string;
    phone: string;
    email?: string;
    neetScore?: number;
    state?: string;
    message?: string;
  }) {
    return this.prisma.admissionEnquiry.create({
      data: {
        fullName: data.fullName,
        phone: data.phone,
        email: data.email || null,
        neetScore: data.neetScore ?? null,
        state: data.state ?? null,
        message: data.message ?? null,
      },
      select: { id: true, status: true, createdAt: true },
    });
  }

  listNcismDisclosures(includeDrafts = false) {
    return this.prisma.ncismDisclosure.findMany({
      where: includeDrafts ? undefined : { status: 'PUBLISHED' },
      orderBy: { sectionKey: 'asc' },
    });
  }

  listAllPages() {
    return this.prisma.page.findMany({ orderBy: { updatedAt: 'desc' } });
  }

  async createOrUpdatePage(
    input: {
      slug: string;
      titleEn: string;
      titleHi?: string;
      summaryEn?: string;
      summaryHi?: string;
      bodyEn: string;
      bodyHi?: string;
    },
    actorId: string,
  ) {
    const existing = await this.prisma.page.findUnique({ where: { slug: input.slug } });
    const saved = existing
      ? await this.prisma.page.update({
          where: { id: existing.id },
          data: {
            ...input,
            version: { increment: 1 },
            updatedBy: actorId,
          },
        })
      : await this.prisma.page.create({
          data: {
            ...input,
            status: 'DRAFT',
            updatedBy: actorId,
          },
        });

    await this.prisma.contentRevision.create({
      data: {
        pageId: saved.id,
        version: saved.version,
        snapshotJson: saved as unknown as Prisma.InputJsonValue,
        changedBy: actorId,
      },
    });
    await this.audit.log({
      actorUserId: actorId,
      action: 'CMS_PAGE_SAVED',
      resourceType: 'Page',
      resourceId: saved.id,
      metadata: { slug: saved.slug, version: saved.version },
    });
    return saved;
  }

  async transitionPageStatus(id: string, status: ContentStatus, actorId: string) {
    const updated = await this.prisma.page.update({
      where: { id },
      data: {
        status,
        publishedAt: status === 'PUBLISHED' ? new Date() : undefined,
        updatedBy: actorId,
      },
    });
    await this.audit.log({
      actorUserId: actorId,
      action: 'CMS_PAGE_STATUS_CHANGED',
      resourceType: 'Page',
      resourceId: id,
      metadata: { status },
    });
    return updated;
  }
}
