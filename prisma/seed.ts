import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const existingJcbs = await prisma.jcb.count();
  if (existingJcbs > 0) {
    console.log("Database already seeded, skipping.");
    return;
  }

  const jcb1 = await prisma.jcb.create({
    data: {
      name: "JCB 3DX Super #1",
      registrationNumber: "MH-12-JC-4021",
      model: "3DX EcoXpert",
      runningHours: 1420.5,
      status: "ACTIVE",
      emiAmount: 42500,
      emiDueDay: 15,
    },
  });

  const jcb2 = await prisma.jcb.create({
    data: {
      name: "JCB 3DX Plus #2",
      registrationNumber: "MH-14-JC-8890",
      model: "3DX Plus",
      runningHours: 980,
      status: "ACTIVE",
      emiAmount: 38000,
      emiDueDay: 5,
    },
  });

  const emp1 = await prisma.employee.create({
    data: {
      name: "Ramesh Patil",
      phone: "9822011223",
      role: "OPERATOR",
      salaryType: "MONTHLY",
      baseSalary: 20000,
      status: "ACTIVE",
    },
  });

  const emp2 = await prisma.employee.create({
    data: {
      name: "Suresh Yadav",
      phone: "9822044556",
      role: "OPERATOR",
      salaryType: "MONTHLY",
      baseSalary: 18000,
      status: "ACTIVE",
    },
  });

  const client1 = await prisma.client.create({
    data: {
      name: "Shree Infra Developers",
      companyName: "Shree Infra Pvt Ltd",
      phone: "9890123456",
      address: "Pune Highway Site",
    },
  });

  const client2 = await prisma.client.create({
    data: {
      name: "Patel Contractors",
      companyName: "Patel Earthmovers",
      phone: "9765432100",
      address: "Chakan MIDC",
    },
  });

  // 1 Paid trip
  const trip1 = await prisma.tripLog.create({
    data: {
      jcbId: jcb1.id,
      employeeId: emp1.id,
      clientId: client1.id,
      date: new Date(Date.now() - 4 * 86400000),
      workedHours: 8,
      ratePerHour: 1200,
      totalRevenue: 9600,
      driverBhatta: 300,
      paymentStatus: "PAID",
      paidAmount: 9600,
    },
  });

  const payment1 = await prisma.payment.create({
    data: {
      clientId: client1.id,
      amount: 9600,
      date: new Date(Date.now() - 3 * 86400000),
      mode: "UPI",
      referenceNo: "UPI-8839201",
    },
  });

  await prisma.paymentAllocation.create({
    data: {
      paymentId: payment1.id,
      tripLogId: trip1.id,
      amount: 9600,
    },
  });

  // 1 Due trip (will show in Alert Center & Payment Requests)
  await prisma.tripLog.create({
    data: {
      jcbId: jcb2.id,
      employeeId: emp2.id,
      clientId: client2.id,
      date: new Date(Date.now() - 2 * 86400000),
      workedHours: 10,
      ratePerHour: 1300,
      totalRevenue: 13000,
      driverBhatta: 400,
      paymentStatus: "DUE",
      paidAmount: 0,
      dueDate: new Date(Date.now() - 86400000),
    },
  });

  // Expiring doc alert
  await prisma.jcbDocument.create({
    data: {
      jcbId: jcb1.id,
      docType: "INSURANCE",
      title: "Policy #INS-2026-991",
      fileUrl: "/uploads/jcb-docs/sample.pdf",
      expiryDate: new Date(Date.now() + 12 * 86400000),
    },
  });

  // Sample expenses across all 3 categories
  await prisma.expense.createMany({
    data: [
      {
        category: "REGULAR",
        subcategory: "FUEL",
        amount: 6500,
        date: new Date(Date.now() - 3 * 86400000),
        jcbId: jcb1.id,
        description: "Diesel refill 70L",
      },
      {
        category: "REGULAR",
        subcategory: "MAINTENANCE",
        amount: 3200,
        date: new Date(Date.now() - 2 * 86400000),
        jcbId: jcb2.id,
        description: "Hydraulic hose replacement",
      },
      {
        category: "DRIVER",
        subcategory: "DRIVER_ADVANCE",
        amount: 2000,
        date: new Date(Date.now() - 2 * 86400000),
        employeeId: emp1.id,
        description: "Mid-month advance",
      },
      {
        category: "EMI",
        subcategory: "TRUCK_EMI",
        amount: 38000,
        date: new Date(Date.now() - 5 * 86400000),
        jcbId: jcb2.id,
        description: "Monthly JCB EMI",
      },
    ],
  });

  console.log("Seeded JCB Fleet database successfully.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
