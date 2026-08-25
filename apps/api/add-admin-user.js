const { PrismaClient } = require('@prisma/client');
const argon2 = require('argon2');

const prisma = new PrismaClient();

async function addAdminUser() {
  try {
    // Check if user already exists
    const existing = await prisma.user.findUnique({
      where: { email: 'chivendeprayer963@gmail.com' },
    });

    if (existing) {
      console.log('❌ User already exists');
      process.exit(0);
    }

    // Hash the password
    const passwordHash = await argon2.hash('Password4AssetAdmin');

    // Create the HR department (or use existing)
    const hrDept = await prisma.department.findFirst({
      where: { name: 'HR' },
    });

    // Create the admin user
    const user = await prisma.user.create({
      data: {
        email: 'chivendeprayer963@gmail.com',
        passwordHash,
        isActive: true,
        employee: {
          create: {
            fullName: 'Prayer Chivende',
            employeeNo: 'ADMIN003',
            departmentId: '0ac71d97-fe11-4b5c-81b5-46a2ccae9ae2', // HR department
            isActive: true,
          },
        },
      },
      include: { employee: true },
    });

    // Assign system_admin role
    const systemAdminRole = await prisma.role.findUnique({
      where: { code: 'system_admin' },
    });

    if (systemAdminRole) {
      await prisma.roleAssignment.create({
        data: {
          userId: user.id,
          roleId: systemAdminRole.id,
        },
      });
      console.log('✅ Admin user created successfully!');
      console.log(`   Email: chivendeprayer963@gmail.com`);
      console.log(`   Name: Prayer Chivende`);
      console.log(`   Password: Password4AssetAdmin`);
      console.log(`   Role: System Administrator`);
    }
  } catch (error) {
    console.error('❌ Error creating admin user:', error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

addAdminUser();
