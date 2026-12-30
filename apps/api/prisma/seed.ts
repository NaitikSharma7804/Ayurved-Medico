import { PrismaClient, RoleCode, ContentStatus } from '@prisma/client';
import { hash } from '@node-rs/argon2';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding PAMCH baseline roles, safe feature flags, and [TO BE PROVIDED] placeholders...');

  const roles: Array<{ code: RoleCode; name: string; description: string }> = [
    { code: 'GUEST', name: 'Guest', description: 'Public pages and enquiry forms' },
    { code: 'PATIENT', name: 'Patient / Customer', description: 'Own records, consultations, prescriptions, orders' },
    { code: 'STUDENT', name: 'Student', description: 'Own attendance, timetable, results, notices' },
    { code: 'FACULTY', name: 'Faculty', description: 'Assigned classes, attendance, materials' },
    { code: 'DOCTOR', name: 'Doctor', description: 'Verified Ayurveda practitioner consultations & e-Rx' },
    { code: 'PHARMACIST', name: 'Pharmacist', description: 'Rx verification, dispensing, batch stock, copy approval' },
    { code: 'RECEPTIONIST', name: 'Receptionist', description: 'Appointments and queue (no clinical notes)' },
    { code: 'STORE_MANAGER', name: 'Store Manager', description: 'Products, orders, shipping, refunds (no clinical records)' },
    { code: 'CONTENT_EDITOR', name: 'Content Editor', description: 'Public CMS content and notices' },
    { code: 'COLLEGE_ADMIN', name: 'College Admin', description: 'Academics, staff, students, disclosures' },
    { code: 'SUPER_ADMIN', name: 'Super Admin', description: 'Users, roles, settings, audit logs' },
  ];

  for (const r of roles) {
    await prisma.role.upsert({
      where: { code: r.code },
      update: { name: r.name, description: r.description },
      create: r,
    });
  }

  // Feature switches (set SEED_STORE_LIVE=true or PHARMACY_STORE_LIVE=true to enable live checkout)
  const storeLive =
    process.env.SEED_STORE_LIVE === 'true' || process.env.PHARMACY_STORE_LIVE === 'true'
      ? 'true'
      : 'false';
  const settings = [
    { key: 'PHARMACY_STORE_LIVE', value: storeLive, description: 'Controls online pharmacy checkout availability' },
    { key: 'COD_ENABLED', value: 'true', description: 'Cash on delivery toggle' },
    { key: 'FREE_CONSULTATION_ENABLED', value: 'true', description: 'Free ASU teleconsultation workflow (fee = 0)' },
    { key: 'APPOINTMENTS_ENABLED', value: 'true', description: 'OPD appointment booking' },
  ];
  for (const s of settings) {
    await prisma.siteSetting.upsert({
      where: { key: s.key },
      update: s.key === 'PHARMACY_STORE_LIVE' && storeLive === 'true' ? { value: 'true' } : {},
      create: s,
    });
  }

  // Classical Ayurvedic Pharmacy Categories
  const categoryDefs = [
    { slug: 'churnas', nameEn: 'Classical Churnas', nameHi: 'शास्त्रीय चूर्ण' },
    { slug: 'vatis', nameEn: 'Vati & Ghanvati', nameHi: 'वटी एवं घनवटी' },
    { slug: 'taila', nameEn: 'Medicated Oils (Taila)', nameHi: 'औषधीय तेल' },
    { slug: 'avaleha', nameEn: 'Avaleha & Rasayana', nameHi: 'अवलेह एवं रसायन' },
    { slug: 'classical-rx', nameEn: 'Classical Rx Formulations', nameHi: 'शास्त्रीय प्रिस्क्रिप्शन योग' },
  ];
  const categoryMap = new Map<string, string>();
  for (const c of categoryDefs) {
    const saved = await prisma.category.upsert({
      where: { slug: c.slug },
      update: { nameEn: c.nameEn, nameHi: c.nameHi },
      create: c,
    });
    categoryMap.set(c.slug, saved.id);
  }

  // Classical AFI Ayurvedic Formulations (zero cure/guarantee claims; verify MRP, HSN & mfg licence in Admin)
  const sampleProducts = [
    {
      categorySlug: 'churnas',
      sku: 'PAMCH-CHU-001',
      slug: 'triphala-churna-100g',
      nameEn: 'Triphala Churna',
      nameHi: 'त्रिफला चूर्ण',
      ingredients: 'Haritaki (Terminalia chebula), Bibhitaki (Terminalia bellirica), Amalaki (Emblica officinalis) — equal parts (AFI classical ratio).',
      form: 'Fine Powder (Churna)',
      packSize: '100 g',
      manufacturer: "Punjab Ayurved College's Pharmacy",
      manufacturingLicenceNo: 'Confirm in Admin',
      mrpPaise: 12000,
      sellingPricePaise: 11000,
      hsnCode: '30049011',
      gstBasisPoints: 500,
      directions: 'As directed by a registered Ayurveda practitioner, traditionally taken with lukewarm water.',
      cautions: 'Store in a cool, dry place. Keep out of reach of children. Confirm dosage during pregnancy.',
      contraindications: 'Consult a physician before use in acute diarrhoea or pediatric cases.',
      isScheduleE1: false,
      requiresPrescription: false,
      batchNumber: 'TRI-26A',
      qty: 120,
    },
    {
      categorySlug: 'churnas',
      sku: 'PAMCH-CHU-002',
      slug: 'ashwagandha-churna-100g',
      nameEn: 'Ashwagandha Churna',
      nameHi: 'अश्वगंधा चूर्ण',
      ingredients: 'Withania somnifera dried root powder (classical single-herb preparation).',
      form: 'Fine Powder (Churna)',
      packSize: '100 g',
      manufacturer: "Punjab Ayurved College's Pharmacy",
      manufacturingLicenceNo: 'Confirm in Admin',
      mrpPaise: 18500,
      sellingPricePaise: 16500,
      hsnCode: '30049011',
      gstBasisPoints: 500,
      directions: 'Use strictly as directed by a registered Ayurveda practitioner.',
      cautions: 'Consult a qualified physician if taking thyroid or sedative medicines.',
      contraindications: 'Not recommended in pregnancy without medical supervision.',
      isScheduleE1: false,
      requiresPrescription: false,
      batchNumber: 'ASH-26A',
      qty: 95,
    },
    {
      categorySlug: 'churnas',
      sku: 'PAMCH-CHU-003',
      slug: 'trikatu-churna-60g',
      nameEn: 'Trikatu Churna',
      nameHi: 'त्रिकटु चूर्ण',
      ingredients: 'Shunthi (Zingiber officinale), Maricha (Piper nigrum), Pippali (Piper longum) — equal parts.',
      form: 'Fine Powder (Churna)',
      packSize: '60 g',
      manufacturer: "Punjab Ayurved College's Pharmacy",
      manufacturingLicenceNo: 'Confirm in Admin',
      mrpPaise: 9500,
      sellingPricePaise: 8500,
      hsnCode: '30049011',
      gstBasisPoints: 500,
      directions: 'Traditionally taken as advised by a registered Ayurveda practitioner.',
      cautions: 'May cause warmth in sensitive individuals; use with caution in hyperacidity.',
      contraindications: 'Avoid during active gastric ulcer unless prescribed.',
      isScheduleE1: false,
      requiresPrescription: true,
      batchNumber: 'TRK-26B',
      qty: 80,
    },
    {
      categorySlug: 'vatis',
      sku: 'PAMCH-VAT-001',
      slug: 'giloy-ghan-vati-60-tabs',
      nameEn: 'Giloy Ghan Vati (Guduchi)',
      nameHi: 'गिलोय घन वटी',
      ingredients: 'Tinospora cordifolia aqueous extract (classical Guduchi Ghan).',
      form: 'Tablets (Vati)',
      packSize: '60 Tablets',
      manufacturer: "Punjab Ayurved College's Pharmacy",
      manufacturingLicenceNo: 'Confirm in Admin',
      mrpPaise: 16000,
      sellingPricePaise: 14500,
      hsnCode: '30049011',
      gstBasisPoints: 500,
      directions: 'Use as directed by a registered Ayurveda practitioner after meals.',
      cautions: 'Patients with autoimmune conditions or on immunosuppressants should consult their doctor.',
      contraindications: 'Monitor blood glucose if used alongside antidiabetic medicines.',
      isScheduleE1: false,
      requiresPrescription: false,
      batchNumber: 'GIL-26A',
      qty: 150,
    },
    {
      categorySlug: 'vatis',
      sku: 'PAMCH-VAT-002',
      slug: 'arogyavardhini-vati-60-tabs',
      nameEn: 'Arogyavardhini Vati',
      nameHi: 'आरोग्यवर्धिनी वटी',
      ingredients: 'Classical herbo-mineral formulation prepared as per Ayurvedic Formulary of India (AFI).',
      form: 'Tablets (Vati)',
      packSize: '60 Tablets',
      manufacturer: "Punjab Ayurved College's Pharmacy",
      manufacturingLicenceNo: 'Confirm in Admin',
      mrpPaise: 21000,
      sellingPricePaise: 19000,
      hsnCode: '30049011',
      gstBasisPoints: 1200,
      directions: 'Strictly under supervision of a registered Ayurveda practitioner.',
      cautions: 'Schedule E(1) — prescription mandatory. Do not exceed prescribed duration.',
      contraindications: 'Contraindicated in pregnancy, lactation, and severe renal impairment.',
      isScheduleE1: true,
      requiresPrescription: true,
      batchNumber: 'ARV-26A',
      qty: 60,
    },
    {
      categorySlug: 'taila',
      sku: 'PAMCH-OIL-001',
      slug: 'mahanarayan-taila-200ml',
      nameEn: 'Mahanarayan Taila',
      nameHi: 'महानारायण तेल',
      ingredients: 'Classical Sesame oil base processed with Bilva, Ashwagandha, Bala, Shatavari & AFI herbs.',
      form: 'Medicated Oil (External Use)',
      packSize: '200 ml',
      manufacturer: "Punjab Ayurved College's Pharmacy",
      manufacturingLicenceNo: 'Confirm in Admin',
      mrpPaise: 26000,
      sellingPricePaise: 23500,
      hsnCode: '30049011',
      gstBasisPoints: 1200,
      directions: 'For external application (Abhyanga) as directed by a physician.',
      cautions: 'Do not apply to broken skin or open wounds. Keep away from eyes.',
      contraindications: 'External use only.',
      isScheduleE1: false,
      requiresPrescription: false,
      batchNumber: 'MNT-26A',
      qty: 75,
    },
    {
      categorySlug: 'taila',
      sku: 'PAMCH-OIL-002',
      slug: 'neem-taila-100ml',
      nameEn: 'Nimba (Neem) Taila',
      nameHi: 'निम्ब (नीम) तेल',
      ingredients: 'Azadirachta indica seed oil (traditional classical preparation).',
      form: 'Medicated Oil (External Use)',
      packSize: '100 ml',
      manufacturer: "Punjab Ayurved College's Pharmacy",
      manufacturingLicenceNo: 'Confirm in Admin',
      mrpPaise: 14000,
      sellingPricePaise: 12500,
      hsnCode: '30049011',
      gstBasisPoints: 1200,
      directions: 'For external application as guided by a registered Ayurveda practitioner.',
      cautions: 'Perform a small patch test before broad application. External use only.',
      contraindications: 'Not for oral consumption.',
      isScheduleE1: false,
      requiresPrescription: false,
      batchNumber: 'NMB-26B',
      qty: 110,
    },
    {
      categorySlug: 'avaleha',
      sku: 'PAMCH-AVL-001',
      slug: 'chyawanprash-avaleha-500g',
      nameEn: 'Chyawanprash Avaleha',
      nameHi: 'च्यवनप्राश अवलेह',
      ingredients: 'Amalaki pulp, Dashamoola, Pippali, Ashwagandha, Ghee, Sesame oil, Honey, Jaggery/Sugar (classical AFI).',
      form: 'Herbal Jam (Avaleha)',
      packSize: '500 g',
      manufacturer: "Punjab Ayurved College's Pharmacy",
      manufacturingLicenceNo: 'Confirm in Admin',
      mrpPaise: 34000,
      sellingPricePaise: 31000,
      hsnCode: '30049011',
      gstBasisPoints: 1200,
      directions: 'Traditionally taken as advised by a registered Ayurveda practitioner.',
      cautions: 'Contains natural sugars; diabetic patients should consult a physician first.',
      contraindications: 'Use under guidance in acute indigestion.',
      isScheduleE1: false,
      requiresPrescription: false,
      batchNumber: 'CHY-26A',
      qty: 90,
    },
    {
      categorySlug: 'avaleha',
      sku: 'PAMCH-AVL-002',
      slug: 'shatavari-kalpa-200g',
      nameEn: 'Shatavari Granules',
      nameHi: 'शतावरी कल्प',
      ingredients: 'Asparagus racemosus root extract with classical base.',
      form: 'Granules',
      packSize: '200 g',
      manufacturer: "Punjab Ayurved College's Pharmacy",
      manufacturingLicenceNo: 'Confirm in Admin',
      mrpPaise: 22500,
      sellingPricePaise: 20500,
      hsnCode: '30049011',
      gstBasisPoints: 1200,
      directions: 'Use as advised by a registered Ayurveda practitioner, traditionally with warm milk.',
      cautions: 'Consult a physician if diabetic due to granule base.',
      contraindications: 'Avoid if allergic to Asparagus species.',
      isScheduleE1: false,
      requiresPrescription: false,
      batchNumber: 'SHT-26A',
      qty: 70,
    },
    {
      categorySlug: 'classical-rx',
      sku: 'PAMCH-RX-001',
      slug: 'punarnavadi-mandoor-60-tabs',
      nameEn: 'Punarnavadi Mandoor',
      nameHi: 'पुनर्नवादि मण्डूर',
      ingredients: 'Classical AFI formulation containing Punarnava, Triphala, Trikatu, Vidanga, and processed Mandoor Bhasma.',
      form: 'Tablets (Classical Rx)',
      packSize: '60 Tablets',
      manufacturer: "Punjab Ayurved College's Pharmacy",
      manufacturingLicenceNo: 'Confirm in Admin',
      mrpPaise: 19500,
      sellingPricePaise: 17500,
      hsnCode: '30049011',
      gstBasisPoints: 1200,
      directions: 'Use strictly under prescription and supervision of a registered Ayurveda practitioner.',
      cautions: 'Schedule E(1) — prescription mandatory. Store tightly closed.',
      contraindications: 'Self-medication not advised; consult physician for duration & lab monitoring.',
      isScheduleE1: true,
      requiresPrescription: true,
      batchNumber: 'PMN-26A',
      qty: 50,
    },
  ];

  const expiryDate = new Date();
  expiryDate.setMonth(expiryDate.getMonth() + 24);

  for (const p of sampleProducts) {
    const categoryId = categoryMap.get(p.categorySlug)!;
    const saved = await prisma.product.upsert({
      where: { sku: p.sku },
      update: {
        isPublished: true,
        copyApprovedByPharmacist: true,
      },
      create: {
        categoryId,
        sku: p.sku,
        slug: p.slug,
        nameEn: p.nameEn,
        nameHi: p.nameHi,
        ingredients: p.ingredients,
        form: p.form,
        packSize: p.packSize,
        manufacturer: p.manufacturer,
        manufacturingLicenceNo: p.manufacturingLicenceNo,
        mrpPaise: p.mrpPaise,
        sellingPricePaise: p.sellingPricePaise,
        hsnCode: p.hsnCode,
        gstBasisPoints: p.gstBasisPoints,
        directions: p.directions,
        cautions: p.cautions,
        contraindications: p.contraindications,
        isScheduleE1: p.isScheduleE1,
        requiresPrescription: p.requiresPrescription,
        copyApprovedByPharmacist: true,
        approvedAt: new Date(),
        isPublished: true,
      },
    });
    const batch = await prisma.batch.upsert({
      where: { productId_batchNumber: { productId: saved.id, batchNumber: p.batchNumber } },
      update: {},
      create: {
        productId: saved.id,
        batchNumber: p.batchNumber,
        expiryDate,
        receivedQty: p.qty,
        availableQty: p.qty,
        lowStockLimit: 10,
      },
    });
    const existingMove = await prisma.inventoryMovement.findFirst({ where: { batchId: batch.id } });
    if (!existingMove) {
      await prisma.inventoryMovement.create({
        data: {
          batchId: batch.id,
          type: 'RECEIVED',
          quantity: p.qty,
          reason: 'Initial pharmacy stock intake',
        },
      });
    }
  }

  // Serviceable pincodes around Sri Ganganagar & major cities
  const pincodes = [
    { pincode: '335037', city: 'Sadulshahar / Morjandkhari', state: 'Rajasthan', serviceable: true, codAllowed: true, etaDays: 2 },
    { pincode: '335001', city: 'Sri Ganganagar', state: 'Rajasthan', serviceable: true, codAllowed: true, etaDays: 2 },
    { pincode: '335512', city: 'Hanumangarh', state: 'Rajasthan', serviceable: true, codAllowed: true, etaDays: 3 },
    { pincode: '151001', city: 'Bathinda', state: 'Punjab', serviceable: true, codAllowed: true, etaDays: 3 },
    { pincode: '302001', city: 'Jaipur', state: 'Rajasthan', serviceable: true, codAllowed: true, etaDays: 4 },
    { pincode: '110001', city: 'New Delhi', state: 'Delhi', serviceable: true, codAllowed: false, etaDays: 4 },
  ];
  for (const pin of pincodes) {
    await prisma.pincodeServiceability.upsert({
      where: { pincode: pin.pincode },
      update: pin,
      create: pin,
    });
  }

  // Published sample notices (placeholder-safe, editable in Admin)
  const notices = [
    {
      slug: 'free-online-ayurvedic-consultation-open',
      category: 'NOTICE',
      titleEn: 'Free Online Ayurvedic Consultation Service (₹0)',
      titleHi: 'निःशुल्क ऑनलाइन आयुर्वेदिक परामर्श सेवा (₹0)',
      summaryEn: 'Patients may book free online consultations with registered Ayurveda practitioners under ASU Telemedicine Guidelines 2020.',
      bodyEn: 'Patients may register via mobile OTP to submit an intake form and connect with verified practitioners. Emergency cases are directed immediately to 108 / 112.',
      status: ContentStatus.PUBLISHED,
      publishedAt: new Date(),
    },
    {
      slug: 'bams-admissions-enquiry-desk',
      category: 'NOTICE',
      titleEn: 'BAMS Admissions Enquiry Desk Open',
      titleHi: 'BAMS प्रवेश पूछताछ डेस्क खुला',
      summaryEn: 'Prospective NEET-UG candidates can submit enquiries online via the Admissions page.',
      bodyEn: 'All BAMS admissions follow NEET-UG and applicable Rajasthan state counselling guidelines. Updated fee schedules and notices are published via the College Admin panel.',
      status: ContentStatus.PUBLISHED,
      publishedAt: new Date(),
    },
  ];
  for (const n of notices) {
    await prisma.notice.upsert({
      where: { slug: n.slug },
      update: {},
      create: n,
    });
  }

  // Verified institution placeholder pages (NO invented college facts)
  const pages = [
    {
      slug: 'about',
      titleEn: 'About PAMCH',
      titleHi: 'PAMCH परिचय',
      summaryEn: 'Punjab Ayurved Medical College and Hospital, established 2008, Sri Ganganagar, Rajasthan.',
      summaryHi: 'पंजाब आयुर्वेद मेडिकल कॉलेज एवं चिकित्सालय, स्थापना 2008, श्री गंगानगर, राजस्थान।',
      bodyEn:
        'Punjab Ayurved Medical College and Hospital (PAMCH), located at Hanumangarh Road, Morjandkhari, Tehsil Sadulshahar, District Sri Ganganagar, Rajasthan 335037, was established in 2008. Detailed history, vision, and mission: [TO BE PROVIDED].',
      bodyHi:
        'पंजाब आयुर्वेद मेडिकल कॉलेज एवं चिकित्सालय (PAMCH), हनुमानगढ़ रोड, मोरझंडखारी, तहसील सादुलशहर, जिला श्री गंगानगर, राजस्थान 335037 की स्थापना 2008 में हुई थी। विस्तृत इतिहास, दृष्टि एवं मिशन: [प्रदान किया जाना शेष]।',
      status: ContentStatus.PUBLISHED,
    },
    {
      slug: 'principal-message',
      titleEn: "Principal's Message",
      titleHi: 'प्राचार्य का संदेश',
      bodyEn: 'Principal name, qualification, official photo, and message: [TO BE PROVIDED].',
      bodyHi: 'प्राचार्य का नाम, योग्यता, आधिकारिक फोटो एवं संदेश: [प्रदान किया जाना शेष]।',
      status: ContentStatus.PUBLISHED,
    },
    {
      slug: 'bams-course',
      titleEn: 'BAMS Course & Syllabus',
      titleHi: 'BAMS पाठ्यक्रम',
      bodyEn:
        'Program: Bachelor of Ayurvedic Medicine and Surgery (BAMS). Sanctioned intake: [TO BE PROVIDED — listings show 59 to 60]. Affiliating University: [TO BE PROVIDED]. Syllabus & academic calendar PDFs: [TO BE PROVIDED].',
      bodyHi:
        'पाठ्यक्रम: बीएएमएस (BAMS)। स्वीकृत प्रवेश क्षमता: [प्रदान किया जाना शेष — सूचियों में 59 से 60]। संबद्ध विश्वविद्यालय: [प्रदान किया जाना शेष]।',
      status: ContentStatus.PUBLISHED,
    },
  ];
  for (const p of pages) {
    await prisma.page.upsert({
      where: { slug: p.slug },
      update: {},
      create: { ...p, publishedAt: new Date() },
    });
  }

  // NCISM disclosure sections (draft placeholders until college provides checklist)
  const ncismSections = [
    { sectionKey: 'leadership', titleEn: 'Principal / Director & Medical Superintendent', titleHi: 'प्राचार्य / निदेशक एवं चिकित्सा अधीक्षक' },
    { sectionKey: 'teaching-staff', titleEn: 'Teaching Staff Details', titleHi: 'शिक्षण संकाय विवरण' },
    { sectionKey: 'non-teaching-staff', titleEn: 'Non-Teaching & Hospital Staff', titleHi: 'गैर-शिक्षण एवं चिकित्सालय कर्मचारी' },
    { sectionKey: 'intake-admissions', titleEn: 'Sanctioned Intake & Admitted Students', titleHi: 'स्वीकृत प्रवेश एवं प्रवेशित छात्र' },
    { sectionKey: 'research-cme', titleEn: 'Research Publications, CME & Awards', titleHi: 'शोध प्रकाशन, CME एवं पुरस्कार' },
    { sectionKey: 'university-approvals', titleEn: 'Affiliating University & NCISM Approvals', titleHi: 'संबद्ध विश्वविद्यालय एवं NCISM अनुमोदन' },
    { sectionKey: 'attendance-opd-ipd', titleEn: 'Monthly Attendance & OPD/IPD Statistics', titleHi: 'मासिक उपस्थिति एवं OPD/IPD आँकड़े' },
  ];
  for (const sec of ncismSections) {
    await prisma.ncismDisclosure.upsert({
      where: { sectionKey: sec.sectionKey },
      update: {},
      create: {
        ...sec,
        contentEn: '[TO BE PROVIDED — Upload dated PDF only after verifying current NCISM checklist. Never publish Aadhaar or patient identities.]',
        contentHi: '[प्रदान किया जाना शेष — वर्तमान NCISM चेकलिस्ट सत्यापन के बाद ही प्रकाशित करें।]',
        status: ContentStatus.DRAFT,
      },
    });
  }

  // Baseline departments placeholder
  const depts = [
    { code: 'KAYACHIKITSA', slug: 'kayachikitsa', nameEn: 'Kayachikitsa (General Medicine)', nameHi: 'कायचिकित्सा' },
    { code: 'PANCHAKARMA', slug: 'panchakarma', nameEn: 'Panchakarma', nameHi: 'पंचकर्म' },
    { code: 'SHALYA', slug: 'shalya-tantra', nameEn: 'Shalya Tantra', nameHi: 'शल्य तंत्र' },
    { code: 'PRASUTI', slug: 'prasuti-stri-roga', nameEn: 'Prasuti Tantra & Stri Roga', nameHi: 'प्रसूति तंत्र एवं स्त्री रोग' },
  ];
  for (const d of depts) {
    await prisma.department.upsert({
      where: { code: d.code },
      update: {},
      create: {
        ...d,
        descriptionEn: '[TO BE PROVIDED — Department faculty, timings, and verified details]',
        descriptionHi: '[प्रदान किया जाना शेष]',
      },
    });
  }

  // Optional local dev super admin (ONLY when SEED_DEV_ADMIN_PASSWORD is explicitly supplied)
  if (process.env.SEED_DEV_ADMIN_PASSWORD && process.env.NODE_ENV !== 'production') {
    const adminEmail = process.env.SEED_DEV_ADMIN_EMAIL || 'admin@pamch.local';
    const passwordHash = await hash(process.env.SEED_DEV_ADMIN_PASSWORD);
    const superAdminRole = await prisma.role.findUniqueOrThrow({ where: { code: 'SUPER_ADMIN' } });
    const admin = await prisma.user.upsert({
      where: { email: adminEmail },
      update: {},
      create: {
        email: adminEmail,
        fullName: 'PAMCH Local Admin [DEV ONLY]',
        passwordHash,
        isEmailVerified: true,
        roles: { create: [{ roleId: superAdminRole.id }] },
      },
    });
    console.log(`Seeded dev-only admin: ${admin.email} (set up TOTP MFA on first login).`);
  }

  // Optional local dev Doctor account (ONLY when SEED_DEV_DOCTOR_PASSWORD is supplied)
  if (process.env.SEED_DEV_DOCTOR_PASSWORD && process.env.NODE_ENV !== 'production') {
    const docEmail = process.env.SEED_DEV_DOCTOR_EMAIL || 'doctor@pamch.local';
    const docPasswordHash = await hash(process.env.SEED_DEV_DOCTOR_PASSWORD);
    const doctorRole = await prisma.role.findUniqueOrThrow({ where: { code: 'DOCTOR' } });
    const dept = await prisma.department.findFirstOrThrow({ where: { code: 'KAYACHIKITSA' } });
    const docUser = await prisma.user.upsert({
      where: { email: docEmail },
      update: {},
      create: {
        email: docEmail,
        fullName: 'Dr. Ayurveda Practitioner [DEV ONLY]',
        passwordHash: docPasswordHash,
        isEmailVerified: true,
        roles: { create: [{ roleId: doctorRole.id }] },
      },
    });
    await prisma.doctorProfile.upsert({
      where: { userId: docUser.id },
      update: {},
      create: {
        userId: docUser.id,
        departmentId: dept.id,
        registrationNo: 'CONFIRM-IN-ADMIN',
        qualification: 'BAMS (Update in Admin)',
        experienceYears: 0,
        isVerifiedByAdmin: true,
        verifiedAt: new Date(),
      },
    });
    console.log(`Seeded dev-only doctor: ${docUser.email} (update name & reg no. in Admin before launch).`);
  }

  // Optional env-driven bootstrap accounts (never hardcode passwords in source code)
  const argonOpts = { memoryCost: 19456, timeCost: 2, parallelism: 1 };

  if (process.env.SEED_ADMIN_EMAIL && process.env.SEED_ADMIN_PASSWORD) {
    const email = process.env.SEED_ADMIN_EMAIL.trim().toLowerCase();
    const passwordHash = await hash(process.env.SEED_ADMIN_PASSWORD, argonOpts);
    const superAdminRole = await prisma.role.findUniqueOrThrow({ where: { code: 'SUPER_ADMIN' } });
    const admin = await prisma.user.upsert({
      where: { email },
      update: { passwordHash, isActive: true, isEmailVerified: true, failedLoginAttempts: 0, lockedUntil: null },
      create: { email, fullName: process.env.SEED_ADMIN_NAME || 'PAMCH Admin', passwordHash, isActive: true, isEmailVerified: true },
    });
    await prisma.userRole.deleteMany({ where: { userId: admin.id, roleId: { not: superAdminRole.id } } });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: admin.id, roleId: superAdminRole.id } },
      update: {},
      create: { userId: admin.id, roleId: superAdminRole.id },
    });
    console.log(`Seeded admin account: ${admin.email}`);
  }

  if (process.env.SEED_DOCTOR_EMAIL && process.env.SEED_DOCTOR_PASSWORD) {
    const email = process.env.SEED_DOCTOR_EMAIL.trim().toLowerCase();
    const passwordHash = await hash(process.env.SEED_DOCTOR_PASSWORD, argonOpts);
    const doctorRole = await prisma.role.findUniqueOrThrow({ where: { code: 'DOCTOR' } });
    const dept = await prisma.department.findFirstOrThrow({ where: { code: 'KAYACHIKITSA' } });
    const docUser = await prisma.user.upsert({
      where: { email },
      update: { passwordHash, isActive: true, isEmailVerified: true, failedLoginAttempts: 0, lockedUntil: null },
      create: { email, fullName: process.env.SEED_DOCTOR_NAME || 'Dr. Somya', passwordHash, isActive: true, isEmailVerified: true },
    });
    await prisma.userRole.deleteMany({ where: { userId: docUser.id, roleId: { not: doctorRole.id } } });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: docUser.id, roleId: doctorRole.id } },
      update: {},
      create: { userId: docUser.id, roleId: doctorRole.id },
    });
    await prisma.doctorProfile.upsert({
      where: { userId: docUser.id },
      update: { isVerifiedByAdmin: true },
      create: {
        userId: docUser.id,
        departmentId: dept.id,
        registrationNo: 'CONFIRM-IN-ADMIN',
        qualification: 'BAMS (Update in Admin)',
        experienceYears: 0,
        isVerifiedByAdmin: true,
        verifiedAt: new Date(),
      },
    });
    console.log(`Seeded doctor account: ${docUser.email}`);
  }

  if (process.env.SEED_PATIENT_EMAIL && process.env.SEED_PATIENT_PASSWORD) {
    const email = process.env.SEED_PATIENT_EMAIL.trim().toLowerCase();
    const passwordHash = await hash(process.env.SEED_PATIENT_PASSWORD, argonOpts);
    const patientRole = await prisma.role.findUniqueOrThrow({ where: { code: 'PATIENT' } });
    const patUser = await prisma.user.upsert({
      where: { email },
      update: { passwordHash, isActive: true, isEmailVerified: true, failedLoginAttempts: 0, lockedUntil: null },
      create: { email, fullName: process.env.SEED_PATIENT_NAME || 'Patient', passwordHash, isActive: true, isEmailVerified: true },
    });
    await prisma.userRole.deleteMany({ where: { userId: patUser.id, roleId: { not: patientRole.id } } });
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: patUser.id, roleId: patientRole.id } },
      update: {},
      create: { userId: patUser.id, roleId: patientRole.id },
    });
    await prisma.patientProfile.upsert({
      where: { userId: patUser.id },
      update: {},
      create: { userId: patUser.id },
    });
    console.log(`Seeded patient account: ${patUser.email}`);
  }

  console.log('Seed completed safely.');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
