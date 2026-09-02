import { AppRole, PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import { DEFAULT_PERMISSION_DEFS, DEFAULT_ROLE_PERMISSIONS } from '../src/rbac/default-permissions';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // Upsert asset tag sequence
  await prisma.assetTagSequence.upsert({
    where: { id: 1 },
    create: { id: 1, nextValue: 1001 },
    update: {},
  });
  console.log('✅ Asset tag sequence');

  // Upsert roles
  const roles: Array<[AppRole, string]> = [
    ['SUPER_USER', 'Super User'],
    ['SYSTEM_ADMINISTRATOR', 'System Administrator'],
    ['REGIONAL_MANAGER', 'Regional Manager'],
    ['SUPERVISOR', 'Supervisor'],
    ['CLERK', 'Clerk'],
    ['system_admin', 'System Administrator'],
    ['ict_admin', 'ICT Administrator'],
    ['finance_officer', 'Finance Officer'],
    ['dept_manager', 'Department Manager'],
    ['employee', 'Employee'],
    ['auditor', 'Auditor'],
  ];
  await Promise.all(
    roles.map(([code, name]) =>
      prisma.role.upsert({
        where: { code },
        create: { code, name },
        update: { name },
      }),
    ),
  );
  console.log('✅ Roles');

  // Upsert permissions
  await Promise.all(
    DEFAULT_PERMISSION_DEFS.map(({ code, label }) =>
      prisma.permission.upsert({
        where: { code },
        create: { code, description: label },
        update: { description: label },
      }),
    ),
  );
  console.log('✅ Permissions');

  for (const [roleCode, permissionCodes] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
    const role = await prisma.role.findUnique({ where: { code: roleCode as AppRole } });
    if (!role) continue;
    const permissionRows = await prisma.permission.findMany({ where: { code: { in: [...permissionCodes] } } });
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    if (permissionRows.length) {
      await prisma.rolePermission.createMany({
        data: permissionRows.map((permission) => ({ roleId: role.id, permissionId: permission.id })),
      });
    }
  }
  console.log('✅ Role permissions');

  // Upsert regions
  const regions = [
    ['HRR', 'Harare Region', 'Head office region in Harare'],
    ['BLR', 'Bulawayo Region', 'Regional office in Bulawayo'],
  ];
  const regionMap: Record<string, string> = {};
  for (const [code, name, description] of regions) {
    const region = await prisma.region.upsert({
      where: { code },
      create: { code, name, description },
      update: { name, description },
    });
    regionMap[name] = region.id;
  }
  console.log('✅ Regions');

  // Upsert areas
  const areas = [
    ['HRR', 'HAR', 'Harare', 'Capital city area'],
    ['HRR', 'CHI', 'Chitungwiza', 'Satellite town area'],
    ['HRR', 'MAR', 'Marondera', 'Eastern suburbs area'],
    ['BLR', 'BUL', 'Bulawayo', 'Bulawayo city area'],
    ['BLR', 'GWE', 'Gweru', 'Midlands area'],
  ];
  const areaMap: Record<string, string> = {};
  for (const [regionCode, areaCode, areaName, description] of areas) {
    const area = await prisma.area.upsert({
      where: { regionId_code: { regionId: regionMap[regionCode === 'HRR' ? 'Harare Region' : 'Bulawayo Region'], code: areaCode } },
      create: {
        regionId: regionMap[regionCode === 'HRR' ? 'Harare Region' : 'Bulawayo Region'],
        code: areaCode,
        name: areaName,
        description,
      },
      update: { name: areaName, description },
    });
    areaMap[areaCode] = area.id;
  }
  console.log('✅ Areas');

  // Upsert positions
  const positions = [
    ['CEO', 'Chief Executive Officer', 'Highest executive position'],
    ['RM', 'Regional Manager', 'Manages a region'],
    ['DM', 'Department Manager', 'Manages a department'],
    ['SUP', 'Supervisor', 'Supervises a team'],
    ['CLK', 'Clerk', 'General staff member'],
    ['ITA', 'ICT Administrator', 'ICT technical staff'],
    ['FIN', 'Finance Officer', 'Finance specialist'],
    ['AUD', 'Auditor', 'Internal auditor'],
  ];
  const positionMap: Record<string, string> = {};
  for (const [code, name, description] of positions) {
    const position = await prisma.position.upsert({
      where: { code },
      create: { code, name, description },
      update: { name, description },
    });
    positionMap[name] = position.id;
  }
  console.log('✅ Positions');

  // Upsert departments with region/area links
  const departments = [
    ['ICT', 'Information & Communication Technology', 'HRR', 'HAR'],
    ['FIN', 'Finance', 'HRR', 'HAR'],
    ['UWR', 'Underwriting', 'HRR', 'HAR'],
    ['CLM', 'Claims', 'HRR', 'HAR'],
    ['HR', 'Human Resources', 'HRR', 'HAR'],
    ['AUD', 'Internal Audit', 'HRR', 'HAR'],
  ];
  const deptMap: Record<string, string> = {};
  for (const [code, name, regionCode, areaCode] of departments) {
    const dept = await prisma.department.upsert({
      where: { code },
      create: {
        code,
        name,
        regionId: regionMap[regionCode === 'HRR' ? 'Harare Region' : 'Bulawayo Region'],
        areaId: areaMap[areaCode],
      },
      update: { 
        name,
        regionId: regionMap[regionCode === 'HRR' ? 'Harare Region' : 'Bulawayo Region'],
        areaId: areaMap[areaCode],
      },
    });
    deptMap[code] = dept.id;
  }
  console.log('✅ Departments');

  // Upsert locations
  const locations = [
    ['Head Office - 3rd Floor', 'Head Office', '12 Borrowdale Road', 'Harare'],
    ['Head Office - Server Room', 'Head Office', '12 Borrowdale Road', 'Harare'],
    ['Bulawayo Branch', 'Bulawayo', '8 Leopold Takawira Avenue', 'Bulawayo'],
  ];
  const locMap: Record<string, string> = {};
  for (const [name, branch, address, city] of locations) {
    const loc = await prisma.location.upsert({
      where: { name },
      create: { name, branch, address, city, areaId: city === 'Bulawayo' ? areaMap.BUL : areaMap.HAR },
      update: { branch, address, city, areaId: city === 'Bulawayo' ? areaMap.BUL : areaMap.HAR },
    });
    locMap[name] = loc.id;
  }
  console.log('✅ Locations');

  // Upsert asset categories
  const categories = [
    ['LAP', 'Laptops'],
    ['PRN', 'Printers'],
    ['NET', 'Networking Equipment'],
    ['FUR', 'Furniture'],
    ['MON', 'Monitors'],
    ['MOB', 'Mobile Phones'],
  ];
  const catMap: Record<string, string> = {};
  for (const [code, name] of categories) {
    const cat = await prisma.assetCategory.upsert({
      where: { code },
      create: { code, name },
      update: { name },
    });
    catMap[code] = cat.id;
  }
  console.log('✅ Asset Categories');

  // Upsert vendors
  const vendors = [
    ['Dell Technologies', 'Dell'],
    ['HP Inc.', 'HP'],
    ['Lenovo', 'Lenovo'],
    ['Microsoft', 'MSFT'],
    ['Apple Inc.', 'Apple'],
    ['Canon Inc.', 'Canon'],
  ];
  const vendorMap: Record<string, string> = {};
  for (const [name, code] of vendors) {
    const vendor = await prisma.vendor.upsert({
      where: { name },
      create: { name, contactPerson: code },
      update: { name },
    });
    vendorMap[name] = vendor.id;
  }
  console.log('✅ Vendors');

  // Upsert organization settings
  await prisma.setting.upsert({
    where: { key: 'organisation' },
    create: {
      key: 'organisation',
      value: {
        name: 'GLOBAL Risk Underwriting Managers (Private) Limited',
        short_name: 'GRUMA',
        currency: 'USD',
        asset_tag_prefix: 'GRUMA-',
      },
    },
    update: {
      value: {
        name: 'GLOBAL Risk Underwriting Managers (Private) Limited',
        short_name: 'GRUMA',
        currency: 'USD',
        asset_tag_prefix: 'GRUMA-',
      },
    },
  });
  console.log('✅ Organization Settings');

  // Upsert notification settings
  await prisma.setting.upsert({
    where: { key: 'notifications' },
    create: {
      key: 'notifications',
      value: {
        warranty_days_before: 30,
        maintenance_days_before: 14,
      },
    },
    update: {
      value: {
        warranty_days_before: 30,
        maintenance_days_before: 14,
      },
    },
  });
  console.log('✅ Notification Settings');

  // Create test users (idempotent using email as unique key)
  // Organizational hierarchy for seed:
  // - System Admins (top level, no supervisor)
  // - Department Managers/Supervisors (manage departments)
  // - Clerks/Employees (report to supervisors)
  
  const testUsers = [
    {
      email: 'superuser@gruma.co.zw',
      legacyEmail: 'chivendetinotenda@gmail.com',
      password: 'GrumaAdmin123!',
      fullName: 'System Administrator',
      employeeNo: 'SA001',
      position: 'Chief Executive Officer',
      role: 'SUPER_USER',
      department: 'HR',
      region: 'Harare Region',
      area: 'HAR',
      supervisor: null as string | null,
      isSuperUser: true,
    },
    {
      email: 'admin@gruma.local',
      password: 'GrumaAdmin123!',
      fullName: 'System Administrator Alias',
      employeeNo: 'SA002',
      position: 'Chief Executive Officer',
      role: 'SYSTEM_ADMINISTRATOR',
      department: 'HR',
      region: 'Harare Region',
      area: 'HAR',
      supervisor: null as string | null,
      isSuperUser: false,
    },
    {
      email: 'ict@gruma.local',
      password: 'GrumaICT123!',
      fullName: 'ICT Administrator',
      employeeNo: 'ICT001',
      position: 'ICT Administrator',
      role: 'SUPERVISOR',
      department: 'ICT',
      region: 'Harare Region',
      area: 'HAR',
      supervisor: 'superuser@gruma.co.zw',
      isSuperUser: false,
    },
    {
      email: 'finance@gruma.local',
      password: 'GrumaFin123!',
      fullName: 'Finance Officer',
      employeeNo: 'FIN001',
      position: 'Finance Officer',
      role: 'finance_officer',
      department: 'FIN',
      region: 'Harare Region',
      area: 'HAR',
      supervisor: 'admin@gruma.local',
      isSuperUser: false,
    },
    {
      email: 'manager@gruma.local',
      password: 'GrumaMgr123!',
      fullName: 'Department Manager',
      employeeNo: 'MGR001',
      position: 'Department Manager',
      role: 'REGIONAL_MANAGER',
      department: 'UWR',
      region: 'Harare Region',
      area: 'HAR',
      supervisor: null as string | null,
      isSuperUser: false,
    },
    {
      email: 'employee@gruma.local',
      password: 'GrumaEmp123!',
      fullName: 'Regular Employee',
      employeeNo: 'EMP001',
      position: 'Clerk',
      role: 'CLERK',
      department: 'ICT',
      region: 'Harare Region',
      area: 'HAR',
      supervisor: 'ict@gruma.local',
      isSuperUser: false,
    },
    {
      email: 'auditor@gruma.local',
      password: 'GrumaAud123!',
      fullName: 'Internal Auditor',
      employeeNo: 'AUD001',
      position: 'Auditor',
      role: 'auditor',
      department: 'AUD',
      region: 'Harare Region',
      area: 'HAR',
      supervisor: 'admin@gruma.local',
      isSuperUser: false,
    },
  ];

  // Map to store created users for supervisor references
  const userMap: Record<string, { id: string; employeeId: string }> = {};

  // Create users first pass (supervisors first to avoid references)
  const supervisorUsers = testUsers.filter(u => u.supervisor === null);
  for (const testUser of supervisorUsers) {
    let existing = await prisma.user.findUnique({
      where: { email: testUser.email },
    });
    if (!existing && 'legacyEmail' in testUser && testUser.legacyEmail) {
      existing = await prisma.user.findUnique({
        where: { email: testUser.legacyEmail },
      });
      if (existing) {
        existing = await prisma.user.update({
          where: { id: existing.id },
          data: { email: testUser.email },
        });
        console.log(`✓ Renamed legacy user ${testUser.legacyEmail} to ${testUser.email}`);
      }
    }

    if (existing) {
      console.log(`✓ User ${testUser.email} already exists`);
      const employee = await prisma.employee.findUnique({
        where: { userId: existing.id },
      });
      if (employee) {
        userMap[testUser.email] = { id: existing.id, employeeId: employee.id };
      }
    } else {
      const passwordHash = await argon2.hash(testUser.password);
      const user = await prisma.user.create({
        data: {
          email: testUser.email,
          passwordHash,
          isActive: true,
          isSuperUser: testUser.isSuperUser,
          employee: {
            create: {
              fullName: testUser.fullName,
              employeeNo: testUser.employeeNo,
              positionId: positionMap[testUser.position],
              regionId: regionMap[testUser.region],
              areaId: areaMap[testUser.area],
              departmentId: deptMap[testUser.department],
              isActive: true,
            },
          },
        },
        include: { employee: true },
      });

      const role = await prisma.role.findUniqueOrThrow({
        where: { code: testUser.role as AppRole },
      });

      await prisma.userRole.create({
        data: {
          userId: user.id,
          roleId: role.id,
        },
      });

      if (user.employee) {
        userMap[testUser.email] = { id: user.id, employeeId: user.employee.id };
      }
      console.log(`✅ Created user ${testUser.email} with role ${testUser.role}`);
    }
  }

  // Create users second pass (with supervisors)
  const subordinateUsers = testUsers.filter(u => u.supervisor !== null);
  for (const testUser of subordinateUsers) {
    const existing = await prisma.user.findUnique({
      where: { email: testUser.email },
    });

    if (existing) {
      console.log(`✓ User ${testUser.email} already exists`);
      const employee = await prisma.employee.findUnique({
        where: { userId: existing.id },
      });
      if (employee) {
        userMap[testUser.email] = { id: existing.id, employeeId: employee.id };
      }
    } else {
      const supervisorEmail = testUser.supervisor!;
      const supervisorData = userMap[supervisorEmail];
      
      if (!supervisorData) {
        console.log(`⚠️  Supervisor ${supervisorEmail} not found for user ${testUser.email}`);
        continue;
      }

      const passwordHash = await argon2.hash(testUser.password);
      const user = await prisma.user.create({
        data: {
          email: testUser.email,
          passwordHash,
          isActive: true,
          isSuperUser: false,
          employee: {
            create: {
              fullName: testUser.fullName,
              employeeNo: testUser.employeeNo,
              positionId: positionMap[testUser.position],
              regionId: regionMap[testUser.region],
              areaId: areaMap[testUser.area],
              departmentId: deptMap[testUser.department],
              supervisorId: supervisorData.employeeId,
              isActive: true,
            },
          },
        },
        include: { employee: true },
      });

      const role = await prisma.role.findUniqueOrThrow({
        where: { code: testUser.role as AppRole },
      });

      await prisma.userRole.create({
        data: {
          userId: user.id,
          roleId: role.id,
        },
      });

      if (user.employee) {
        userMap[testUser.email] = { id: user.id, employeeId: user.employee.id };
      }
      console.log(`✅ Created user ${testUser.email} with role ${testUser.role} (supervisor: ${supervisorEmail})`);
    }
  }

  // Regional responsibility is separate from a user's home region and supports
  // managers responsible for more than one region.
  const regionalManager = userMap['manager@gruma.local'];
  if (regionalManager) {
    await prisma.userRegion.upsert({
      where: {
        userId_regionId: {
          userId: regionalManager.id,
          regionId: regionMap['Harare Region'],
        },
      },
      create: {
        userId: regionalManager.id,
        regionId: regionMap['Harare Region'],
      },
      update: {},
    });
  }

  // Create test assets
  const testAssets = [
    {
      name: 'Dell Latitude 5540',
      assetTag: 'GRUMA-000001',
      category: 'LAP',
      brand: 'Dell',
      model: 'Latitude 5540',
      serialNumber: 'DL123456',
      vendor: 'Dell Technologies',
      department: 'ICT',
      location: 'Head Office - 3rd Floor',
      purchaseCost: 1200,
      purchaseDate: new Date('2024-01-15'),
      warrantyExpiry: new Date('2026-01-15'),
    },
    {
      name: 'HP LaserJet Pro',
      assetTag: 'GRUMA-000002',
      category: 'PRN',
      brand: 'HP',
      model: 'M404',
      serialNumber: 'HP987654',
      vendor: 'HP Inc.',
      department: 'FIN',
      location: 'Head Office - 3rd Floor',
      purchaseCost: 450,
      purchaseDate: new Date('2023-06-20'),
      warrantyExpiry: new Date('2025-06-20'),
    },
    {
      name: 'Samsung Monitor 27"',
      assetTag: 'GRUMA-000003',
      category: 'MON',
      brand: 'Samsung',
      model: 'S27R750',
      serialNumber: 'SAM456789',
      vendor: 'Dell Technologies',
      department: 'UWR',
      location: 'Bulawayo Branch',
      purchaseCost: 280,
      purchaseDate: new Date('2023-11-01'),
      warrantyExpiry: new Date('2025-11-01'),
    },
    {
      name: 'Lenovo ThinkPad T14',
      assetTag: 'GRUMA-000004',
      category: 'LAP',
      brand: 'Lenovo',
      model: 'ThinkPad T14',
      serialNumber: 'LEN789012',
      vendor: 'Lenovo',
      department: 'ICT',
      location: 'Head Office - Server Room',
      purchaseCost: 1100,
      purchaseDate: new Date('2024-02-20'),
      warrantyExpiry: new Date('2027-02-20'),
    },
    {
      name: 'Apple iPhone 15',
      assetTag: 'GRUMA-000005',
      category: 'MOB',
      brand: 'Apple',
      model: 'iPhone 15',
      serialNumber: 'APL345678',
      vendor: 'Apple Inc.',
      department: 'HR',
      location: 'Head Office - 3rd Floor',
      purchaseCost: 900,
      purchaseDate: new Date('2024-03-05'),
      warrantyExpiry: new Date('2026-03-05'),
    },
  ];

  for (const asset of testAssets) {
    const existing = await prisma.asset.findFirst({
      where: { serialNumber: asset.serialNumber },
    });

    if (existing) {
      console.log(`✓ Asset ${asset.name} already exists`);
    } else {
      await prisma.asset.create({
        data: {
          assetTag: asset.assetTag,
          name: asset.name,
          categoryId: catMap[asset.category],
          brand: asset.brand,
          model: asset.model,
          serialNumber: asset.serialNumber,
          vendorId: vendorMap[asset.vendor],
          departmentId: deptMap[asset.department],
          locationId: locMap[asset.location],
          purchaseCost: new Prisma.Decimal(asset.purchaseCost),
          purchaseDate: asset.purchaseDate,
          warrantyExpiry: asset.warrantyExpiry,
          currency: 'USD',
          status: 'available',
          condition: 'good',
          usefulLifeYears: 5,
          depreciationMethod: 'straight_line',
          residualValue: new Prisma.Decimal(0),
          notes: 'Development seed data',
        },
      });

      console.log(`✅ Created asset ${asset.name}`);
    }
  }

  // Create asset assignments demonstrating that ANY user type can hold assets
  // Every organizational role uses the one assignment relation.
  console.log('\n📦 Creating asset assignments (demonstrating all user types can hold assets)...');
  
  const assetAssignments = [
    { assetTag: 'GRUMA-000001', employeeEmail: 'employee@gruma.local', notes: 'Assigned to Clerk' },
    { assetTag: 'GRUMA-000002', employeeEmail: 'manager@gruma.local', notes: 'Assigned to Department Manager' },
    { assetTag: 'GRUMA-000003', employeeEmail: 'superuser@gruma.co.zw', notes: 'Assigned to Super User' },
    { assetTag: 'GRUMA-000004', employeeEmail: 'ict@gruma.local', notes: 'Assigned to Supervisor' },
    { assetTag: 'GRUMA-000005', employeeEmail: 'admin@gruma.local', notes: 'Assigned to System Administrator' },
  ];

  for (const assignment of assetAssignments) {
    const asset = await prisma.asset.findUnique({
      where: { assetTag: assignment.assetTag },
    });

    const employee = await prisma.employee.findFirst({
      where: { user: { email: assignment.employeeEmail } },
    });

    if (asset && employee) {
      const existing = await prisma.assetAssignment.findFirst({
        where: {
          assetId: asset.id,
          returnedDate: null,
        },
      });

      if (!existing) {
        await prisma.assetAssignment.create({
          data: {
            assetId: asset.id,
            employeeId: employee.id,
            assignedDate: new Date(),
            notes: assignment.notes,
          },
        });
        console.log(`✅ Assigned ${asset.name} to ${assignment.employeeEmail}`);
      }
    }
  }

  console.log('\n✅ Database seeding completed successfully!');
  console.log('\nDevelopment user credentials:');
  testUsers.forEach((user) => {
    console.log(`  ${user.email} / ${user.password}`);
  });
}

import { Prisma } from '@prisma/client';
main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error('❌ Seed error:', error);
    await prisma.$disconnect();
    process.exit(1);
  });
