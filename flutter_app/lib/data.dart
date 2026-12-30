import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';

String value(Map<String, dynamic> m, String key, [String fallback = '']) {
  final v = m[key];
  return v is String && v.trim().isNotEmpty ? v : fallback;
}
String dateKey(DateTime d) =>
    '${d.year}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';

class Doctor {
  const Doctor(this.id, this.name, this.specialty, this.clinic, this.fee,
      {this.slots = const [], this.experience = '', this.about = ''});
  final String id, name, specialty, clinic, experience, about;
  final num? fee;
  final List<String> slots;
  factory Doctor.fromDoc(String id, Map<String, dynamic> m) {
    final fee = m['doctor_fee'] ?? m['fee'];
    return Doctor(id, value(m, 'name', 'Doctor'),
        value(m, 'specialization', value(m, 'specialty', 'General Physician')),
        value(m, 'clinicName', 'Clinic'), fee is num ? fee : num.tryParse('$fee'),
        slots: (m['availableSlots'] is List)
            ? (m['availableSlots'] as List).whereType<String>().toList()
            : const [],
        experience: value(m, 'experience'), about: value(m, 'about'));
  }
}

class Visit {
  const Visit(this.id, this.doctorId, this.doctorName, this.specialty,
      this.date, this.time, this.status, this.fee);
  final String id, doctorId, doctorName, specialty, date, time, status;
  final num? fee;
  bool get active => ['confirmed', 'pending'].contains(status);
  Visit cancelled() =>
      Visit(id, doctorId, doctorName, specialty, date, time, 'cancelled', fee);
  factory Visit.fromDoc(String id, Map<String, dynamic> m) => Visit(
        id, value(m, 'doctorId'), value(m, 'doctorName', 'Doctor'),
        value(m, 'specialty'), value(m, 'appointmentDate'),
        value(m, 'appointmentTime'), value(m, 'status', 'unknown'),
        m['fee'] is num ? m['fee'] as num : null,
      );
}

class HealthNote {
  const HealthNote(this.id, this.type, this.title, this.date, this.description);
  final String id, type, title, date, description;
  factory HealthNote.fromDoc(String id, Map<String, dynamic> m) {
    final d = m['date'] ?? m['createdAt'];
    return HealthNote(id, value(m, 'type', 'Other'), value(m, 'title', 'Record'),
        d is Timestamp ? dateKey(d.toDate()) : d is String ? d : '',
        value(m, 'description'));
  }
}

class Notice {
  const Notice(this.title, this.message, this.read);
  final String title, message;
  final bool read;
}

class PatientData {
  PatientData({required this.name, required this.doctors, required this.visits,
    required this.records, required this.notices});
  final String name;
  final List<Doctor> doctors;
  final List<Visit> visits;
  final List<HealthNote> records;
  final List<Notice> notices;
}

abstract class PatientRepository {
  bool get demo;
  String? get email;
  Future<PatientData> load();
  Future<void> book(Doctor doctor, DateTime date, String time);
  Future<void> cancel(String id);
  Future<void> addRecord(String type, String title, String description);
  Future<void> signOut();
}

class DemoRepository implements PatientRepository {
  @override bool get demo => true;
  @override String? get email => 'demo@example.com';
  static const doctors = [
    Doctor('d1', 'Dr. Amina Malik', 'General Physician', 'Vitalis Family Clinic', 1500,
        slots: ['09:00 AM', '10:30 AM', '04:00 PM'], experience: '8 years', about: 'Fictional doctor for exploring the booking flow.'),
    Doctor('d2', 'Dr. Hamza Shah', 'Cardiologist', 'Vitalis Medical Centre', 2500,
        slots: ['11:00 AM', '02:00 PM', '05:00 PM'], experience: '12 years', about: 'Fictional specialist for the mobile demonstration.'),
    Doctor('d3', 'Dr. Sara Khan', 'Dermatologist', 'Vitalis Skin Clinic', 2000,
        slots: ['10:00 AM', '12:00 PM', '03:30 PM'], experience: '6 years'),
    Doctor('d4', 'Dr. Zain Ali', 'Pediatrician', 'Vitalis Family Clinic', 1800,
        slots: ['09:30 AM', '11:30 AM', '04:30 PM'], experience: '9 years'),
  ];
  final List<Visit> _visits = [];
  final List<HealthNote> _records = [
    const HealthNote('r1', 'Laboratory', 'Sample laboratory report', '2026-06-15', 'Illustrative record. No clinical findings.'),
  ];
  final List<Notice> _notices = [
    const Notice('Welcome to Vitalis', 'This demo uses fictional data. Try the appointment flow.', false),
  ];
  int _sequence = 0;
  @override Future<PatientData> load() async => PatientData(
      name: 'Alex', doctors: doctors, visits: List.of(_visits.reversed),
      records: List.of(_records.reversed), notices: List.of(_notices.reversed));
  @override Future<void> book(Doctor doctor, DateTime date, String time) async {
    final today = DateUtilsLocal.today();
    if (date.isBefore(today) || !doctor.slots.contains(time)) {
      throw StateError('Choose a valid date and time.');
    }
    if (_visits.any((v) => v.active && v.doctorId == doctor.id &&
        v.date == dateKey(date) && v.time == time)) {
      throw StateError('You already requested this time.');
    }
    _visits.add(Visit('demo-${++_sequence}', doctor.id, doctor.name,
        doctor.specialty, dateKey(date), time, 'pending', doctor.fee));
    _notices.add(const Notice('Request saved', 'Sample appointment added to your demo history. No clinic was contacted.', false));
  }
  @override Future<void> cancel(String id) async {
    final i = _visits.indexWhere((v) => v.id == id && v.active);
    if (i == -1) throw StateError('Only active requests can be cancelled.');
    _visits[i] = _visits[i].cancelled();
  }
  @override Future<void> addRecord(String type, String title, String description) async {
    if (title.trim().isEmpty) throw StateError('Enter a title.');
    _records.add(HealthNote('r-${++_sequence}', type, title.trim(), dateKey(DateTime.now()), description.trim()));
  }
  @override Future<void> signOut() async {}
}

class DateUtilsLocal {
  static DateTime today() {
    final now = DateTime.now();
    return DateTime(now.year, now.month, now.day);
  }
}

/// Explicit opt-in to a configured Firebase test project.
/// All clinical and appointment mutations remain disabled until the backend
/// provides authenticated server-side booking, availability and status checks.
class FirebasePatientRepository implements PatientRepository {
  FirebasePatientRepository(this.auth, this.db);
  final FirebaseAuth auth;
  final FirebaseFirestore db;
  @override bool get demo => false;
  @override String? get email => auth.currentUser?.email;
  String get uid => auth.currentUser?.uid ?? (throw StateError('Sign in first.'));
  @override Future<PatientData> load() async {
    final userId = uid;
    final result = await Future.wait([
      db.collection('users').doc(userId).get(),
      db.collection('doctors').get(),
      db.collection('appointments').where('patientId', isEqualTo: userId).get(),
      db.collection('medicalRecords').where('patientId', isEqualTo: userId).get(),
      db.collection('notifications').where('userId', isEqualTo: userId).get(),
    ]);
    if (auth.currentUser?.uid != userId) throw StateError('Session changed.');
    final profile = result[0] as DocumentSnapshot<Map<String, dynamic>>;
    final doctors = result[1] as QuerySnapshot<Map<String, dynamic>>;
    final visits = result[2] as QuerySnapshot<Map<String, dynamic>>;
    final records = result[3] as QuerySnapshot<Map<String, dynamic>>;
    final notices = result[4] as QuerySnapshot<Map<String, dynamic>>;
    final appointments = visits.docs.map((d) => Visit.fromDoc(d.id, d.data())).toList()
      ..sort((a,b) => b.date.compareTo(a.date));
    final notes = records.docs.map((d) => HealthNote.fromDoc(d.id, d.data())).toList()
      ..sort((a,b) => b.date.compareTo(a.date));
    return PatientData(name: value(profile.data() ?? {}, 'fullName', 'Patient'),
      doctors: doctors.docs.where((d) => d.data()['isActive'] != false).map((d) => Doctor.fromDoc(d.id,d.data())).toList(),
      visits: appointments, records: notes,
      notices: notices.docs.map((d) => Notice(value(d.data(),'title','Notification'),value(d.data(),'message'), d.data()['read']==true)).toList());
  }
  @override Future<void> book(Doctor doctor, DateTime date, String time) async => throw StateError('Booking is available in demo mode only.');
  @override Future<void> cancel(String id) async => throw StateError('Live appointment changes are disabled.');
  @override Future<void> addRecord(String type, String title, String description) async => throw StateError('Live record changes are disabled.');
  @override Future<void> signOut() => auth.signOut();
}

const firebaseEnabled = bool.fromEnvironment('VITALIS_FIREBASE');
Future<FirebasePatientRepository> connectFirebase() async {
  const api = String.fromEnvironment('FIREBASE_API_KEY');
  const appId = String.fromEnvironment('FIREBASE_APP_ID');
  const project = String.fromEnvironment('FIREBASE_PROJECT_ID');
  const sender = String.fromEnvironment('FIREBASE_MESSAGING_SENDER_ID');
  const database = String.fromEnvironment('FIRESTORE_DATABASE_ID', defaultValue: '(default)');
  if ([api, appId, project, sender].any((v) => v.isEmpty)) {
    throw StateError('Firebase test-project settings are missing.');
  }
  final app = Firebase.apps.isEmpty ? await Firebase.initializeApp(options: const FirebaseOptions(
    apiKey: api, appId: appId, projectId: project, messagingSenderId: sender,
  )) : Firebase.app();
  final db = FirebaseFirestore.instanceFor(app: app, databaseId: database);
  db.settings = const Settings(persistenceEnabled: false);
  return FirebasePatientRepository(FirebaseAuth.instanceFor(app: app), db);
}
