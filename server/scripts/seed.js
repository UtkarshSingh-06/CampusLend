import dotenv from 'dotenv';
dotenv.config();

import mongoose from 'mongoose';
import { User } from '../src/models/User.js';
import { Item } from '../src/models/Item.js';
import { Loan } from '../src/models/Loan.js';
import { Review } from '../src/models/Review.js';
import { Membership } from '../src/models/Membership.js';
import { Organization } from '../src/models/Organization.js';
import { RefreshToken } from '../src/models/RefreshToken.js';
import { Notification } from '../src/models/Notification.js';
import { isPlaceholderImageUrl } from '../src/utils/itemImage.js';
import { ensureDefaultOrganization, ensureMembership } from '../src/services/tenantService.js';

/** Remove stale random placeholder URLs from existing rows (e.g. old seed data). */
export async function purgePlaceholderImages() {
  const withUrl = await Item.find({ imageUrl: { $exists: true, $ne: '' } });
  for (const item of withUrl) {
    if (isPlaceholderImageUrl(item.imageUrl)) {
      item.unset('imageUrl');
      await item.save();
    }
  }
}

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/campuslend';

export async function seedDatabase() {
  await Promise.all([
    User.deleteMany({}),
    Item.deleteMany({}),
    Loan.deleteMany({}),
    Review.deleteMany({}),
    Membership.deleteMany({}),
    Organization.deleteMany({}),
    RefreshToken.deleteMany({}),
    Notification.deleteMany({}),
  ]);

  const org = await ensureDefaultOrganization();

  const [alice, bob, carol, dave] = await User.create([
    {
      name: 'Alice Lender',
      email: 'alice@campus.test',
      password: 'password123',
      emailVerified: true,
      role: 'student',
    },
    {
      name: 'Bob Borrower',
      email: 'bob@campus.test',
      password: 'password123',
      emailVerified: true,
      role: 'student',
    },
    {
      name: 'Carol Neighbor',
      email: 'carol@campus.test',
      password: 'password123',
      emailVerified: true,
      role: 'student',
    },
    {
      name: 'Dave Student',
      email: 'dave@campus.test',
      password: 'password123',
      emailVerified: true,
      role: 'student',
    },
  ]);

  const admin = await User.create({
    name: 'Campus Admin',
    email: 'admin@campus.test',
    password: 'password123',
    emailVerified: true,
    role: 'institution_admin',
  });

  for (const user of [alice, bob, carol, dave, admin]) {
    const membership = await ensureMembership(user._id, org._id, user.role);
    membership.verificationStatus = 'verified';
    await membership.save();
  }

  const items = await Item.create([
    {
      owner: alice._id,
      organization: org._id,
      title: 'Calculus Early Transcendentals',
      description: `James Stewart, 8th edition hardcover. Covers single- and multivariable calculus with practice problems at the end of each chapter.

Light yellow highlighting in Chapters 2–4 only; binding is solid and pages are clean elsewhere. ISBN sticker is still on the back cover.

Typical loan: 1–2 weeks for exam prep or homework catch-up. Pickup on north campus near the science quad; message me for a specific time.`,
      category: 'textbook',
      condition: 'good',
      isListed: true,
      isAvailable: true,
    },
    {
      owner: alice._id,
      title: 'TI-84 Plus CE',
      description: `Color-screen TI-84 Plus CE in the matte black case. Includes the micro-USB charging cable and a quick-start sheet.

Battery holds a full week of daily use. Screen has no scratches; keys all register correctly. Required for several intro stats and calculus courses that allow this model.

Please return with charge cable and case. I can meet outside the math building between classes for handoff.`,
      category: 'electronics',
      condition: 'good',
      isListed: true,
      isAvailable: false,
    },
    {
      owner: bob._id,
      title: 'Canon EOS Rebel Kit',
      description: `Canon EOS Rebel T7 DSLR body with EF-S 18–55mm kit lens, neck strap, and one 16 GB SD card.

Shutter count is moderate; auto-focus and exposure modes work well for club events and project b-roll. Lens has light dust (does not affect photos at f/5.6+). Battery + charger included.

Borrower should use the padded bag I provide. 18+ or faculty sponsor preferred for multi-day loans. Return with card formatted or files transferred off.`,
      category: 'camera',
      condition: 'fair',
      isListed: true,
      isAvailable: false,
    },
    {
      owner: carol._id,
      title: 'Cordless Drill Set',
      description: `18V cordless drill/driver with keyless chuck, two lithium batteries, charger, and a 20-piece bit set in a hard case.

Torque is fine for dorm furniture, shelf mounting, and IKEA-style assembly. Batteries hold about 30–40 minutes of intermittent use each.

Not currently listed publicly — contact me if you need it for a one-day fix. Please do not use on masonry or stripped screws (bring your own anchors).`,
      category: 'tools',
      condition: 'good',
      isListed: false,
      isAvailable: true,
    },
    {
      owner: dave._id,
      title: 'Chemistry Lab Goggles',
      description: `ANSI Z87.1-rated chemical splash goggles with indirect vents. Fit over most prescription glasses; adjustable elastic strap.

Sanitized with alcohol wipes between every loan. No cracks in the polycarbonate lens; anti-fog coating is worn but still usable with a little dish soap trick.

Required for Gen Chem and organic lab sections. Typical loan is one lab block or a full lab day — return the same evening if possible.`,
      category: 'lab',
      condition: 'new',
      isListed: true,
      isAvailable: true,
    },
    {
      owner: alice._id,
      title: 'Organic Chemistry Solutions Manual',
      description: `Student solutions manual for the Wade organic chemistry sequence (mechanisms, spectroscopy, and synthesis problems).

No pen or pencil marks inside — only the previous owner's name on the inside cover. Step-by-step answers match the 9th-edition problem numbering used in our department.

Pair this with the main text for problem sets. Keep away from food and coffee; return dry and unmarked.`,
      category: 'textbook',
      condition: 'good',
      isListed: true,
      isAvailable: true,
    },
    {
      owner: bob._id,
      title: 'MacBook USB-C Hub',
      description: `Compact aluminum USB-C hub: HDMI 4K@30Hz, SD + microSD readers, and three USB 3.0 Type-A ports (5 Gbps).

Works with MacBook Air/Pro and most Windows USB-C laptops without extra drivers. HDMI is handy for seminar presentations; SD slot reads camera cards for media club.

Please do not daisy-chain another powered hub. Return with any borrowed HDMI cable tucked in the mesh pouch.`,
      category: 'electronics',
      condition: 'good',
      isListed: true,
      isAvailable: true,
    },
    {
      owner: carol._id,
      title: 'Studying Lamp',
      description: `Clamp-on desk lamp with warm 3000K LED panel and flexible gooseneck. Clamps to shelves up to 1.5″ thick — ideal for lofted dorm beds.

Three brightness levels; lowest setting is enough for late-night reading without disturbing a roommate. USB wall plug included (no battery).

Cosmetic scuffs on the clamp from a prior move; light head is clean. Pickup from south residence hall lobby.`,
      category: 'other',
      condition: 'fair',
      isListed: true,
      isAvailable: true,
    },
    {
      owner: dave._id,
      title: 'Physics I Lab Kit',
      description: `Intro circuits kit: half-size breadboard, jumper wire assortment, resistors/capacitors starter pack, and a basic digital multimeter.

Enough to complete Physics I and II lab write-ups that ask for series/parallel circuits and Ohm's law measurements. Multimeter leads are labeled; 9 V battery included for demos.

Store wires coiled in the zip bag. Report any missing components when you return so I can restock before the next borrower.`,
      category: 'lab',
      condition: 'good',
      isListed: true,
      isAvailable: true,
    },
    {
      owner: alice._id,
      title: 'Linear Algebra Textbook',
      description: `Gilbert Strang, Introduction to Linear Algebra, 5th edition. Classic MIT-style treatment of vectors, matrices, eigenvalues, and applications.

Cover corners are softened from backpack wear; interior pages are unmarked. A few dog-eared pages in the SVD chapter — easy to flatten.

Great for MATH 240 and CS theory prep. I'll lend up to three weeks if you need it for a full module.`,
      category: 'textbook',
      condition: 'fair',
      isListed: true,
      isAvailable: true,
    },
    {
      owner: bob._id,
      title: 'Tripod with Phone Mount',
      description: `Lightweight aluminum tripod extending to about 50″ with a spring-loaded phone clamp (fits phones 2.4–3.6″ wide without a case).

Smooth pan head for simple tracking shots at club events, group project interviews, and portfolio B-roll. Rubber feet grip classroom floors; bag hook at the center column.

Includes Bluetooth shutter remote (CR2032 battery). Collapses to 15″ for backpack carry. Please wipe down feet if used outdoors.`,
      category: 'camera',
      condition: 'good',
      isListed: true,
      isAvailable: true,
    },
    {
      owner: carol._id,
      title: 'Tool Set (screwdrivers & wrenches)',
      description: `Household tool roll: Phillips + flat screwdrivers (6 sizes), adjustable wrench, needle-nose pliers, tape measure, and hex keys.

Perfect for IKEA/Bed Bath-style furniture, bike seat adjustments, and loose desk screws. Handles show wear but grips are intact.

Everything lives in the labeled canvas roll — return tools to their slots so the next person can find them quickly.`,
      category: 'tools',
      condition: 'worn',
      isListed: true,
      isAvailable: true,
    },
    {
      owner: dave._id,
      title: 'Scientific Calculator',
      description: `Casio fx-991EX ClassWiz — approved for many departmental exams that allow non-graphing calculators.

Solar + battery power; spreadsheet and QR features work. Screen protector applied day one; keys are crisp with no sticky residue.

Comes with slide-on hard case and quick reference card. Reset mode cleared before each handoff so exam mode presets stay fair.`,
      category: 'electronics',
      condition: 'good',
      isListed: true,
      isAvailable: true,
    },
    {
      owner: alice._id,
      title: 'Data Structures & Algorithms',
      description: `Cormen, Leiserson, Rivest & Stein (CLRS) hardcover — the standard algorithms reference for upper-division CS.

Dense but complete: big-O, graphs, DP, greedy methods, and NP-completeness. This copy has a small coffee ring on the bottom edge of the cover (pages unaffected).

Pickup near the main library steps. Ideal for interview prep or co-op semester — ask if you need an extra week.`,
      category: 'textbook',
      condition: 'good',
      isListed: true,
      isAvailable: true,
    },
    {
      owner: bob._id,
      title: 'Ring Light 10"',
      depositCents: 1500,
      rentalFeeCents: 300,
      description: `10″ LED ring light on a desktop stand with three color temps (warm, neutral, cool) and ten brightness steps.

USB-powered from a laptop or wall adapter (both cables included). Even, shadow-soft lighting for Zoom interviews, streaming, and headshot practice.

Phone holder clip attaches to the stand center. Please coil cables loosely and avoid bending the gooseneck past 90°.`,
      category: 'camera',
      condition: 'new',
      isListed: true,
      isAvailable: true,
    },
    {
      owner: carol._id,
      title: 'Economics Principles',
      description: `N. Gregory Mankiw, Principles of Microeconomics, 8th edition. One term of highlighted marginal notes in Chapters 1–8 only.

Clear explanations of supply/demand, elasticity, market structures, and welfare economics — matches the intro ECON syllabus here.

Paperback with reinforced spine tape. Great for exam review or if you're waitlisted on the bookstore rental queue.`,
      category: 'textbook',
      condition: 'good',
      isListed: true,
      isAvailable: true,
    },
  ]);

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  const loanRequested = await Loan.create({
    item: items[0]._id,
    borrower: bob._id,
    owner: alice._id,
    status: 'requested',
    message: 'Need for midterm review',
    requestedAt: new Date(now - 2 * day),
    statusHistory: [
      { status: 'requested', at: new Date(now - 2 * day), by: bob._id },
    ],
  });

  const loanApproved = await Loan.create({
    item: items[1]._id,
    borrower: carol._id,
    owner: alice._id,
    status: 'approved',
    requestedAt: new Date(now - 5 * day),
    approvedAt: new Date(now - 4 * day),
    dueDate: new Date(now + 10 * day),
    statusHistory: [
      { status: 'requested', at: new Date(now - 5 * day), by: carol._id },
      { status: 'approved', at: new Date(now - 4 * day), by: alice._id },
    ],
  });

  const loanBorrowed = await Loan.create({
    item: items[2]._id,
    borrower: dave._id,
    owner: bob._id,
    status: 'borrowed',
    requestedAt: new Date(now - 12 * day),
    approvedAt: new Date(now - 11 * day),
    borrowedAt: new Date(now - 10 * day),
    dueDate: new Date(now - 1 * day),
    statusHistory: [
      { status: 'requested', at: new Date(now - 12 * day), by: dave._id },
      { status: 'approved', at: new Date(now - 11 * day), by: bob._id },
      { status: 'borrowed', at: new Date(now - 10 * day), by: bob._id },
    ],
  });

  const loanReturned = await Loan.create({
    item: items[4]._id,
    borrower: alice._id,
    owner: dave._id,
    status: 'returned',
    requestedAt: new Date(now - 30 * day),
    approvedAt: new Date(now - 29 * day),
    borrowedAt: new Date(now - 28 * day),
    returnedAt: new Date(now - 20 * day),
    dueDate: new Date(now - 21 * day),
    statusHistory: [
      { status: 'requested', at: new Date(now - 30 * day), by: alice._id },
      { status: 'approved', at: new Date(now - 29 * day), by: dave._id },
      { status: 'borrowed', at: new Date(now - 28 * day), by: dave._id },
      { status: 'returned', at: new Date(now - 20 * day), by: dave._id },
    ],
  });

  await Loan.create([
    {
      item: items[0]._id,
      borrower: carol._id,
      owner: alice._id,
      status: 'rejected',
      requestedAt: new Date(now - 8 * day),
      rejectedAt: new Date(now - 7 * day),
      statusHistory: [
        { status: 'requested', at: new Date(now - 8 * day), by: carol._id },
        { status: 'rejected', at: new Date(now - 7 * day), by: alice._id },
      ],
    },
    {
      item: items[4]._id,
      borrower: bob._id,
      owner: dave._id,
      status: 'cancelled',
      requestedAt: new Date(now - 3 * day),
      cancelledAt: new Date(now - 2 * day),
      statusHistory: [
        { status: 'requested', at: new Date(now - 3 * day), by: bob._id },
        { status: 'cancelled', at: new Date(now - 2 * day), by: bob._id },
      ],
    },
  ]);

  await Item.updateMany({}, { $set: { organization: org._id } });
  await Loan.updateMany({}, { $set: { organization: org._id } });

  await Review.create([
    {
      loan: loanReturned._id,
      reviewer: alice._id,
      reviewee: dave._id,
      rating: 5,
      comment: 'Spotless goggles, easy pickup.',
    },
    {
      loan: loanReturned._id,
      reviewer: dave._id,
      reviewee: alice._id,
      rating: 4,
      comment: 'Returned on time.',
    },
  ]);
  await Review.updateMany({}, { $set: { organization: org._id } });

  console.log('Seed complete.');
  console.log('Users (password: password123):');
  console.log('  alice@campus.test, bob@campus.test, carol@campus.test, dave@campus.test');
  console.log('  admin@campus.test (institution_admin)');
  console.log('Sample loan ids:', {
    requested: loanRequested._id.toString(),
    approved: loanApproved._id.toString(),
    borrowed: loanBorrowed._id.toString(),
    returned: loanReturned._id.toString(),
  });
}

async function main() {
  await mongoose.connect(MONGODB_URI);
  await purgePlaceholderImages();
  await seedDatabase();
  await mongoose.disconnect();
}

const isDirect = process.argv[1]?.endsWith('seed.js');
if (isDirect) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}