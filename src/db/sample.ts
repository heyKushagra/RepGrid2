import { randomUUID } from "node:crypto";
import { today, add, modes } from "@/app/model";
const names =
  `Aarav Sharma,Priya Patel,Rohan Mehta,Ananya Rao,Vikram Singh,Neha Gupta,Arjun Nair,Kavya Iyer,Rahul Verma,Sneha Shah,Aditya Joshi,Meera Reddy,Karan Malhotra,Nisha Jain,Akash Yadav,Simran Kaur,Manish Kumar,Isha Kapoor,Varun Das,Riya Agarwal,Dev Patel,Diya Menon,Abhay Kumar,Sana Khan,Harsh Mishra,Tanya Bhat,Ankit Sharma,Pooja Chawla,Vivek Pandey,Shreya Singh,Sahil Ali,Ritika Jain,Rohit Saini,Aditi Rao,Yash Kapoor,Anjali Desai,Mohit Khanna,Deepa Nair,Nikhil Sinha,Shruti Bose`.split(
    ",",
  );
export function sample(gym_id: string) {
  const row = () => ({ gym_id, id: randomUUID(), sample: true });
  const now = today();
  const plans = ["Monthly", "Quarterly", "Half Yearly", "Annual"].map(
    (name, i) => ({
      ...row(),
      name,
      duration_days: [30, 90, 180, 365][i],
      price: [1500, 4000, 7500, 12000][i],
    }),
  );
  const members = names.map((name, i) => {
    const p = plans[[0, 1, 0, 3, 1, 0, 2][i % 7]],
      end_date = add(
        now,
        [0, 1, 2, 3, 3, 4, 6, 7, -1, -2, -4, -6, -10][i] ??
          p.duration_days - (i % 4 === 0 ? 0 : i % 19),
      ),
      start_date = add(end_date, -p.duration_days);
    return {
      ...row(),
      name,
      phone: `98${String(72102011 + i * 23127)}`,
      gender: i % 2 ? "Female" : "Male",
      plan: p.id,
      start_date,
      end_date,
      joined: i >= 32 ? now : add(start_date, -365),
    };
  });
  const payments = Array.from({ length: 6 }, (_, i) => {
    const dt = new Date(now);
    dt.setUTCDate(1);
    dt.setUTCMonth(dt.getUTCMonth() - 5 + i);
    const first = dt.toISOString().slice(0, 10);
    return Array.from({ length: [12, 18, 15, 23, 20, 25][i] }, (_, j) => {
      const m = members[i === 5 && j < 8 ? 32 + j : (j * 7 + 3 * i) % 32],
        p = plans.find((p) => p.id === m.plan)!;
      return {
        ...row(),
        member: m.id,
        mode: modes[j % 3],
        amount: p.price,
        paid_on:
          i === 5 ? add(now, -Math.min(j, +now.slice(-2) - 1)) : add(first, j),
        note: p.name,
      };
    });
  }).flat();
  return { plans, members, payments };
}
