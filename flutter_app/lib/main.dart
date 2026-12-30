import 'package:flutter/material.dart';
import 'data.dart';

const navy = Color(0xff16324a);
const blue = Color(0xff0478b5);
const muted = Color(0xff516879);
const paper = Color(0xfff5f8fa);
const line = Color(0xffdce7ec);

void main() => runApp(const VitalisApp());

class VitalisApp extends StatelessWidget {
  const VitalisApp({super.key, this.repository});
  final PatientRepository? repository;
  @override Widget build(BuildContext context) => MaterialApp(
    title: 'Vitalis AI', debugShowCheckedModeBanner: false,
    theme: ThemeData(useMaterial3: true,
      colorScheme: ColorScheme.fromSeed(seedColor: blue, surface: Colors.white),
      scaffoldBackgroundColor: paper,
      textTheme: const TextTheme(
        headlineLarge: TextStyle(fontSize: 34, fontWeight: FontWeight.w700, color: navy, letterSpacing: -1.6),
        headlineSmall: TextStyle(fontSize: 23, fontWeight: FontWeight.w700, color: navy, letterSpacing: -.5),
        titleLarge: TextStyle(fontSize: 18, fontWeight: FontWeight.w700, color: navy),
        titleMedium: TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: navy),
        bodyLarge: TextStyle(fontSize: 16, color: navy),
        bodyMedium: TextStyle(fontSize: 14, color: muted),
      ),
      appBarTheme: const AppBarTheme(backgroundColor: paper, surfaceTintColor: Colors.transparent, foregroundColor: navy, centerTitle: false),
      filledButtonTheme: FilledButtonThemeData(style: FilledButton.styleFrom(
        minimumSize: const Size(0, 48), shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)))),
      inputDecorationTheme: InputDecorationTheme(filled: true, fillColor: Colors.white,
        border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: line)),
        enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: line))),
      navigationBarTheme: const NavigationBarThemeData(backgroundColor: Colors.white, indicatorColor: Color(0xffd9edf8))),
    home: repository != null ? PatientShell(repository: repository!) : const EntryScreen(),
  );
}

class EntryScreen extends StatefulWidget {
  const EntryScreen({super.key});
  @override State<EntryScreen> createState() => _EntryScreenState();
}

class _EntryScreenState extends State<EntryScreen> {
  PatientRepository? repo;
  bool busy = false;
  String? error;
  @override Widget build(BuildContext context) {
    if (repo != null) {
      return PatientShell(repository: repo!, onExit: () => setState(() => repo = null));
    }
    return Scaffold(body: SafeArea(child: Center(child: SingleChildScrollView(
      padding: const EdgeInsets.all(26), child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 470),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Brand(), const SizedBox(height: 48),
          Container(height: 220, width: double.infinity,
            decoration: BoxDecoration(color: const Color(0xffdceef5), borderRadius: BorderRadius.circular(24)),
            child: const Center(child: Icon(Icons.health_and_safety_outlined, color: blue, size: 112))),
          const SizedBox(height: 33),
          Text('Your health.\nCloser to you.', style: Theme.of(context).textTheme.headlineLarge),
          const SizedBox(height: 12),
          const Text('Find a doctor, plan a visit and keep your health information together.', style: TextStyle(fontSize: 17, color: muted, height: 1.5)),
          const SizedBox(height: 26),
          SizedBox(width: double.infinity, child: FilledButton(onPressed: busy ? null : () => setState(() => repo = DemoRepository()), child: const Text('Explore demo'))),
          const SizedBox(height: 8),
          const Text('Fictional doctors and records. Nothing is sent to a clinic.'),
          if (firebaseEnabled) ...[
            const SizedBox(height: 18),
            SizedBox(width: double.infinity, child: OutlinedButton(onPressed: busy ? null : connect, child: Text(busy ? 'Connecting…' : 'Sign in to test Firebase'))),
          ],
          if (error != null) Text(error!, style: const TextStyle(color: Colors.red)),
        ]),
      ),
    ))));
  }
  Future<void> connect() async {
    setState(() {busy = true; error = null;});
    try {
      final remote = await connectFirebase();
      if (!mounted) return;
      if (remote.auth.currentUser == null) {
        final ok = await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) => SignIn(repository: remote)));
        if (ok != true) return;
      }
      if (mounted) setState(() => repo = remote);
    } catch (_) {
      if (mounted) setState(() => error = 'Could not connect. Check the test-project configuration.');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }
}

class SignIn extends StatefulWidget {
  const SignIn({super.key, required this.repository});
  final FirebasePatientRepository repository;
  @override State<SignIn> createState() => _SignInState();
}
class _SignInState extends State<SignIn> {
  final email = TextEditingController(), pass = TextEditingController();
  final key = GlobalKey<FormState>();
  bool loading = false;
  String? error;
  @override void dispose() {email.dispose(); pass.dispose(); super.dispose();}
  @override Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Patient sign-in')),
    body: ListView(padding: const EdgeInsets.all(24), children: [
      const Text('Use an existing test patient account. Live changes are disabled.'),
      const SizedBox(height: 24),
      Form(key: key, child: Column(children: [
        TextFormField(controller: email, keyboardType: TextInputType.emailAddress, decoration: const InputDecoration(labelText: 'Email'), validator: (s) => (s ?? '').contains('@') ? null : 'Enter an email.'),
        const SizedBox(height: 14),
        TextFormField(controller: pass, obscureText: true, decoration: const InputDecoration(labelText: 'Password'), validator: (s) => (s ?? '').isEmpty ? 'Enter your password.' : null),
        const SizedBox(height: 20),
        if (error != null) Text(error!, style: const TextStyle(color: Colors.red)),
        SizedBox(width: double.infinity, child: FilledButton(onPressed: loading ? null : submit, child: Text(loading ? 'Signing in…' : 'Sign in'))),
      ])),
    ]));
  Future<void> submit() async {
    if (!key.currentState!.validate()) return;
    setState(() {loading = true;error = null;});
    try {
      await widget.repository.auth.signInWithEmailAndPassword(email: email.text.trim(),password: pass.text);
      if (mounted) Navigator.pop(context, true);
    } catch (_) { if (mounted) setState(() => error = 'Sign-in failed. Check your details and try again.'); }
    finally { if (mounted) setState(() => loading = false); }
  }
}

class Brand extends StatelessWidget {
  const Brand({super.key});
  @override Widget build(BuildContext context) => Row(mainAxisSize: MainAxisSize.min, children: [
    Container(width: 34, height: 34, decoration: BoxDecoration(color: blue, borderRadius: BorderRadius.circular(9)), child: const Icon(Icons.add, color: Colors.white, size: 26)),
    const SizedBox(width: 8),
    const Text('vitalis', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 24, color: navy, letterSpacing: -1.3)),
    const Text(' AI', style: TextStyle(color: blue, fontSize: 17, fontWeight: FontWeight.w600)),
  ]);
}

class Surface extends StatelessWidget {
  const Surface({super.key, required this.child, this.padding = const EdgeInsets.all(16)});
  final Widget child;
  final EdgeInsets padding;
  @override Widget build(BuildContext context) => Container(
    padding: padding, decoration: BoxDecoration(color: Colors.white,
      border: Border.all(color: line), borderRadius: BorderRadius.circular(16)), child: child);
}

class PatientShell extends StatefulWidget {
  const PatientShell({super.key, required this.repository, this.onExit});
  final PatientRepository repository;
  final VoidCallback? onExit;
  @override State<PatientShell> createState() => _PatientShellState();
}
class _PatientShellState extends State<PatientShell> {
  PatientData? data;
  bool loading = true;
  bool saving = false;
  String? error;
  int tab = 0;
  String specialty = 'All', search = '', historyFilter = 'All';
  final searchController = TextEditingController();
  @override void dispose() {searchController.dispose();super.dispose();}
  PatientRepository get repo => widget.repository;
  @override void initState() {super.initState(); refresh();}
  Future<void> refresh() async {
    setState(() {loading = true;error = null;});
    try {
      final next = await repo.load();
      if (mounted) setState(() => data = next);
    } catch (_) {
      if (mounted) setState(() {data = null;error = 'Could not load your data. Try again.';});
    } finally {if (mounted) setState(() => loading = false);}
  }
  void show(String message) {
    if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
  }
  void openDoctors([String filter = 'All']) => setState(() {tab = 1;specialty = filter;search = '';searchController.clear();});
  Future<void> book(Doctor doctor) async {
    if (!repo.demo) {show('Live booking requires a secure availability service.');return;}
    final saved = await Navigator.of(context).push<bool>(MaterialPageRoute(builder: (_) =>
      BookingScreen(doctor: doctor, repository: repo)));
    if (saved == true && mounted) {
      setState(() {tab = 2;historyFilter = 'All';});
      await refresh();
      show('Demo request saved. No clinic was contacted.');
    }
  }
  Future<void> cancel(Visit visit) async {
    if (saving || !repo.demo) return;
    final ok = await showDialog<bool>(context: context, builder: (context) => AlertDialog(
      title: const Text('Cancel this request?'), content: Text('${visit.doctorName}\n${visit.date} · ${visit.time}'),
      actions: [TextButton(onPressed: () => Navigator.pop(context,false), child: const Text('Keep request')),
        FilledButton(onPressed: () => Navigator.pop(context,true), child: const Text('Cancel request'))],
    ));
    if (ok != true || !mounted) return;
    setState(() => saving = true);
    try {await repo.cancel(visit.id); if (mounted) await refresh(); show('Demo request cancelled.');}
    catch (_) {show('Could not cancel the request.');}
    finally {if (mounted) setState(() => saving = false);}
  }
  @override Widget build(BuildContext context) {
    final nav = const [
      NavigationDestination(icon: Icon(Icons.home_outlined), selectedIcon: Icon(Icons.home), label: 'Home'),
      NavigationDestination(icon: Icon(Icons.medical_services_outlined), selectedIcon: Icon(Icons.medical_services), label: 'Doctors'),
      NavigationDestination(icon: Icon(Icons.calendar_month_outlined), selectedIcon: Icon(Icons.calendar_month), label: 'Visits'),
      NavigationDestination(icon: Icon(Icons.folder_outlined), selectedIcon: Icon(Icons.folder), label: 'Records'),
      NavigationDestination(icon: Icon(Icons.person_outline), selectedIcon: Icon(Icons.person), label: 'Profile'),
    ];
    return Scaffold(
      appBar: AppBar(title: const Brand(), actions: [
        IconButton(tooltip: 'Notifications', onPressed: data == null ? null : () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => NoticesScreen(notices: data!.notices))), icon: const Icon(Icons.notifications_none_rounded)),
        IconButton(tooltip: 'Refresh', onPressed: loading || saving ? null : refresh, icon: const Icon(Icons.refresh)), const SizedBox(width: 6),
      ]),
      body: Column(children: [
        Container(width: double.infinity, color: const Color(0xffe6f2f8), padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
          child: Text(repo.demo ? 'Demo mode · fictional data' : 'Firebase test project · read only', style: const TextStyle(fontSize: 12, color: navy, fontWeight: FontWeight.w600))),
        Expanded(child: loading ? const Center(child: CircularProgressIndicator()) :
          error != null ? Center(child: Padding(padding: const EdgeInsets.all(20),child: Column(mainAxisSize: MainAxisSize.min, children:[Text(error!), const SizedBox(height: 12), FilledButton(onPressed: refresh,child: const Text('Retry'))]))) :
          LayoutBuilder(builder: (context, constraints) {
            final content = Center(child: ConstrainedBox(constraints: const BoxConstraints(maxWidth: 740), child: switch(tab) {
              0 => home(data!), 1 => doctors(data!), 2 => visits(data!), 3 => records(data!), _ => profile(data!),
            }));
            if (constraints.maxWidth < 750) return content;
            return Row(children: [
              NavigationRail(selectedIndex: tab, labelType: NavigationRailLabelType.all,
                onDestinationSelected: (i) => setState(() => tab = i),
                destinations: nav.map((n) => NavigationRailDestination(icon: n.icon, selectedIcon: n.selectedIcon, label: Text(n.label))).toList()),
              const VerticalDivider(width: 1, color: line), Expanded(child: content),
            ]);
          })),
      ]),
      bottomNavigationBar: MediaQuery.sizeOf(context).width < 750 ? NavigationBar(
        selectedIndex: tab, destinations: nav,
        onDestinationSelected: (i) => setState(() => tab = i),
        labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
      ) : null,
    );
  }
  Widget page(List<Widget> children) => ListView(key: ValueKey(tab), padding: const EdgeInsets.fromLTRB(20, 24, 20, 30), children: children);
  Widget heading(String title, [String? sub]) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
    Text(title, style: Theme.of(context).textTheme.headlineLarge),
    if (sub != null) ...[const SizedBox(height: 7),Text(sub)],
    const SizedBox(height: 22),
  ]);
  Widget section(String label) => Padding(padding: const EdgeInsets.only(top: 24,bottom: 12), child: Text(label,style: Theme.of(context).textTheme.headlineSmall));
  Widget home(PatientData d) {
    final upcoming = d.visits.where((v)=>v.active && v.date.compareTo(dateKey(DateTime.now()))>=0).toList()..sort((a,b)=>a.date.compareTo(b.date));
    return page([
      Text('PATIENT PORTAL', style: const TextStyle(letterSpacing: 1.3, fontWeight: FontWeight.w600, color: blue, fontSize: 11)),
      const SizedBox(height: 10), heading('Hello, ${d.name.split(' ').first}.','How can we help you today?'),
      Container(padding: const EdgeInsets.all(21), decoration: BoxDecoration(color: navy,borderRadius: BorderRadius.circular(18)), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        const Icon(Icons.medical_services_outlined, color: Color(0xff83cdef), size: 30),const SizedBox(height: 16),
        const Text('Find the right doctor.',style: TextStyle(color: Colors.white,fontSize: 27, fontWeight: FontWeight.w700,letterSpacing: -.9)),
        const SizedBox(height: 8), const Text('Explore specialties and plan your next visit.',style: TextStyle(color: Color(0xffd6e5ee))),
        const SizedBox(height: 18),
        FilledButton.icon(onPressed: () => openDoctors(), style: FilledButton.styleFrom(backgroundColor: Colors.white,foregroundColor: navy), icon: const Icon(Icons.search), label: const Text('Find doctors')),
      ])),
      section('Your next visit'),
      if (upcoming.isEmpty) Surface(child: Column(crossAxisAlignment: CrossAxisAlignment.start,children:[
        const Text('No upcoming appointments',style: TextStyle(fontWeight: FontWeight.w700,color: navy,fontSize: 16)),
        const SizedBox(height: 6),const Text('Your appointment requests will appear here.'), TextButton(onPressed: ()=>openDoctors(),child: const Text('Browse doctors')),
      ])) else visitCard(upcoming.first),
      section('Explore specialties'),
      Wrap(spacing: 8,runSpacing: 8,children: d.doctors.map((doc)=>doc.specialty).toSet().map((s)=>ActionChip(label:Text(s),onPressed:()=>openDoctors(s))).toList()),
      section('Your care'),
      Surface(padding: EdgeInsets.zero,child: Column(children:[
        ListTile(leading: const Icon(Icons.folder_open,color: blue),title: const Text('Medical records'),subtitle: const Text('View your health documents'),trailing: const Icon(Icons.chevron_right),onTap:()=>setState(()=>tab=3)),
        const Divider(height: 1,color:line),
        ListTile(leading: const Icon(Icons.chat_bubble_outline,color:blue),title: const Text('Care assistant'),subtitle: const Text('Help using the patient portal'),trailing: const Icon(Icons.chevron_right),onTap:()=>Navigator.of(context).push(MaterialPageRoute(builder:(_)=>const CareAssistant()))),
      ])),
    ]);
  }
  Widget doctors(PatientData d) {
    final specialties = ['All',...d.doctors.map((doc)=>doc.specialty).toSet()];
    final filtered = d.doctors.where((doc)=>(specialty=='All'||specialty==doc.specialty) &&
      '${doc.name} ${doc.specialty} ${doc.clinic}'.toLowerCase().contains(search.trim().toLowerCase())).toList();
    return page([
      heading('Find a doctor','Browse by name or specialty.'),
      TextField(key: const Key('doctor-search'),controller: searchController, onChanged:(v)=>setState(()=>search=v),decoration: const InputDecoration(hintText:'Search doctors',prefixIcon:Icon(Icons.search))),
      const SizedBox(height: 12),
      Wrap(spacing: 6,runSpacing: 4,children:specialties.map((s)=>ChoiceChip(label:Text(s),selected:specialty==s,onSelected:(_)=>setState(()=>specialty=s))).toList()),
      const SizedBox(height: 19),
      Text('${filtered.length} ${filtered.length==1?'doctor':'doctors'}', style: const TextStyle(color:muted,fontWeight:FontWeight.w600)), const SizedBox(height: 12),
      if(filtered.isEmpty) const Surface(child:Text('No doctors match your search. Try another name or specialty.')),
      ...filtered.map((doc)=>Padding(padding:const EdgeInsets.only(bottom:12),child:Surface(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
        Row(children:[
          CircleAvatar(radius: 26,backgroundColor: const Color(0xffdceef7), child: Text(doc.name.replaceFirst('Dr. ','').split(' ').where((w)=>w.isNotEmpty).take(2).map((w)=>w[0]).join(),style:const TextStyle(color:blue,fontWeight:FontWeight.w700))),
          const SizedBox(width:13),
          Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(doc.name,style:Theme.of(context).textTheme.titleMedium),Text(doc.specialty,style:const TextStyle(color:blue)),Text(doc.clinic)])),
        ]),
        if(doc.experience.isNotEmpty) Padding(padding:const EdgeInsets.only(top:12),child:Text('Experience: ${doc.experience}')),
        if(doc.about.isNotEmpty) Padding(padding:const EdgeInsets.only(top:6),child:Text(doc.about)),
        const SizedBox(height:14),
        Wrap(alignment:WrapAlignment.spaceBetween,crossAxisAlignment:WrapCrossAlignment.center,spacing:16,runSpacing:8,children:[
          Text(doc.fee==null?'Fee unavailable':'PKR ${doc.fee}',style:const TextStyle(color:navy,fontWeight:FontWeight.w700)),
          FilledButton(onPressed: repo.demo?()=>book(doc):null,child:Text(repo.demo?'Book visit':'Read only')),
        ]),
      ])))),
    ]);
  }
  Widget visitCard(Visit v) => Surface(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
    Wrap(spacing:8,runSpacing:4,crossAxisAlignment:WrapCrossAlignment.center,children:[
      Text(v.status.toUpperCase(),style:TextStyle(color:v.status=='cancelled'?muted:blue,fontWeight:FontWeight.w700,fontSize:12)),
      Text(v.id,style:const TextStyle(fontSize:11,color:muted)),
    ]),
    const SizedBox(height:10),Text(v.doctorName,style:Theme.of(context).textTheme.titleLarge),Text(v.specialty),
    const Divider(height: 26,color:line),
    Text('${v.date}  ·  ${v.time}',style:const TextStyle(color:navy,fontWeight:FontWeight.w600)),
    if(v.fee!=null) Text('Consultation: PKR ${v.fee}'),
    if(repo.demo && v.active) TextButton(onPressed:saving?null:()=>cancel(v),child:const Text('Cancel request')),
  ]));
  Widget visits(PatientData d) {
    final list = d.visits.where((v)=>historyFilter=='All'||(historyFilter=='Active'?v.active:!v.active)).toList();
    return page([
      heading('Appointments','Review your visit requests and status.'),
      Wrap(spacing:8,children:['All','Active','Past'].map((f)=>ChoiceChip(label:Text(f),selected:historyFilter==f,onSelected:(_)=>setState(()=>historyFilter=f))).toList()),
      const SizedBox(height:18),
      if(list.isEmpty) Surface(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[const Text('No appointments in this view.'),if(repo.demo) TextButton(onPressed:()=>openDoctors(),child:const Text('Find a doctor'))])),
      ...list.map((v)=>Padding(padding:const EdgeInsets.only(bottom:12),child:visitCard(v))),
    ]);
  }
  Widget records(PatientData d) => page([
    heading('Medical records',repo.demo?'Sample records stay in this session.':'Your existing patient records (read only).'),
    if(repo.demo) FilledButton.icon(onPressed:() async {
      final changed = await Navigator.push<bool>(context,MaterialPageRoute(builder:(_)=>RecordEditor(repository:repo)));
      if(changed==true && mounted) await refresh();
    },icon:const Icon(Icons.add),label:const Text('Add sample record')),
    const SizedBox(height:16),
    if(d.records.isEmpty) const Surface(child:Text('No records yet.')),
    ...d.records.map((r)=>Padding(padding:const EdgeInsets.only(bottom:10),child:Surface(padding:EdgeInsets.zero,child:ListTile(
      leading: const Icon(Icons.description_outlined,color:blue),title:Text(r.title),subtitle:Text('${r.type} · ${r.date}'),trailing:const Icon(Icons.chevron_right),
      onTap:()=>Navigator.push(context,MaterialPageRoute(builder:(_)=>Scaffold(appBar:AppBar(title:const Text('Record details')),body:ListView(padding:const EdgeInsets.all(20),children:[Text(r.title,style:Theme.of(context).textTheme.headlineSmall),const SizedBox(height:12),Text('${r.type} · ${r.date}'),const SizedBox(height:16),Surface(child:Text(r.description.isEmpty?'No description available.':r.description))])))),
    )))),
  ]);
  Widget profile(PatientData d) => page([
    heading('Your profile'),
    Surface(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
      const CircleAvatar(radius:32,backgroundColor:Color(0xffdceef7),child:Icon(Icons.person_outline,color:blue,size:34)),
      const SizedBox(height:14),Text(d.name,style:Theme.of(context).textTheme.headlineSmall),
      Text(repo.email??'No email'), const SizedBox(height:12),Text(repo.demo?'Sample patient account':'Connected test patient account'),
    ])),
    section('Account'),
    Surface(padding:EdgeInsets.zero,child:Column(children:[
      ListTile(leading:const Icon(Icons.notifications_none,color:blue),title:const Text('Notifications'),trailing:const Icon(Icons.chevron_right),onTap:()=>Navigator.push(context,MaterialPageRoute(builder:(_)=>NoticesScreen(notices:d.notices)))),
      const Divider(height:1,color:line),
      const ListTile(leading:Icon(Icons.lock_outline,color:blue),title:Text('Privacy'),subtitle:Text('Demo details are in memory only. Live test mode reads your own account.')),
      if(widget.onExit!=null) ...[const Divider(height:1,color:line),ListTile(leading:const Icon(Icons.logout,color:blue),title:Text(repo.demo?'Exit demo':'Sign out'),onTap:() async {
        try {await repo.signOut();if(mounted) widget.onExit?.call();} catch (_) {show('Could not sign out. Try again.');}
      })],
    ])),
  ]);
}

class BookingScreen extends StatefulWidget {
  const BookingScreen({super.key,required this.doctor,required this.repository});
  final Doctor doctor;
  final PatientRepository repository;
  @override State<BookingScreen> createState()=>_BookingScreenState();
}
class _BookingScreenState extends State<BookingScreen>{
  DateTime date=DateUtilsLocal.today().add(const Duration(days:1));
  String? time,error;
  bool busy=false;
  @override Widget build(BuildContext context)=>Scaffold(
    appBar:AppBar(title:const Text('Request appointment')),
    body:ListView(padding:const EdgeInsets.all(20),children:[
      Text(widget.doctor.name,style:Theme.of(context).textTheme.headlineSmall),Text('${widget.doctor.specialty} · ${widget.doctor.clinic}'),
      const SizedBox(height:16),const Text('Demo booking only. Choose a fictional time. No reservation or payment will be made.'),
      const SizedBox(height:24),Text('Preferred date',style:Theme.of(context).textTheme.titleLarge),
      const SizedBox(height:9),OutlinedButton.icon(onPressed:busy?null:() async {
        final selected=await showDatePicker(context:context,initialDate:date,firstDate:DateUtilsLocal.today(),lastDate:DateUtilsLocal.today().add(const Duration(days:90)));
        if(selected!=null&&mounted) setState((){date=selected;time=null;error=null;});
      },icon:const Icon(Icons.calendar_today_outlined),label:Text(dateKey(date))),
      const SizedBox(height:20),Text('Preferred time',style:Theme.of(context).textTheme.titleLarge),const SizedBox(height:10),
      Wrap(spacing:8,runSpacing:8,children:widget.doctor.slots.map((s)=>ChoiceChip(label:Text(s),selected:time==s,onSelected:busy?null:(_)=>setState((){time=s;error=null;}))).toList()),
      const SizedBox(height:24),Surface(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[
        Text('Consultation fee',style:Theme.of(context).textTheme.titleMedium),const SizedBox(height:6),
        Text(widget.doctor.fee==null?'Unavailable':'PKR ${widget.doctor.fee}',style:Theme.of(context).textTheme.headlineSmall),
        const SizedBox(height:8),const Text('No payment is collected. Sample requests are marked pending.'),
      ])),
      if(error!=null) Padding(padding:const EdgeInsets.symmetric(vertical:12),child:Text(error!,style:const TextStyle(color:Colors.red))),
      const SizedBox(height:20),
      FilledButton(onPressed:busy||time==null?null:submit,child:Text(busy?'Saving…':'Save demo request')),
    ]),
  );
  Future<void> submit() async{
    if(time==null||busy)return;
    setState((){busy=true;error=null;});
    try{await widget.repository.book(widget.doctor,date,time!);if(mounted)Navigator.pop(context,true);}
    catch(e){if(mounted)setState(()=>error=e is StateError?e.message.toString():'Unable to save. Try again.');}
    finally{if(mounted)setState(()=>busy=false);}
  }
}

class RecordEditor extends StatefulWidget{
  const RecordEditor({super.key,required this.repository});
  final PatientRepository repository;
  @override State<RecordEditor> createState()=>_RecordEditorState();
}
class _RecordEditorState extends State<RecordEditor>{
  final title=TextEditingController(),description=TextEditingController();
  final form=GlobalKey<FormState>();
  String type='Other';bool busy=false;String? error;
  @override void dispose(){title.dispose();description.dispose();super.dispose();}
  @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:const Text('Add sample record')),body:ListView(padding:const EdgeInsets.all(20),children:[
    const Text('Use fictional information only. Records reset when the demo ends.'),const SizedBox(height:20),
    Form(key:form,child:Column(children:[
      DropdownButtonFormField<String>(value:type,decoration:const InputDecoration(labelText:'Record type'),items:['Prescription','Laboratory','Scan','Allergy','Vaccination','Other'].map((s)=>DropdownMenuItem(value:s,child:Text(s))).toList(),onChanged:busy?null:(v)=>setState(()=>type=v??'Other')),
      const SizedBox(height:14),
      TextFormField(controller:title,maxLength:100,decoration:const InputDecoration(labelText:'Title'),validator:(v)=>(v??'').trim().isEmpty?'Enter a title.':null),
      const SizedBox(height:10),
      TextFormField(controller:description,maxLines:4,maxLength:500,decoration:const InputDecoration(labelText:'Description')),
      if(error!=null)Text(error!,style:const TextStyle(color:Colors.red)),
      const SizedBox(height:10),SizedBox(width:double.infinity,child:FilledButton(onPressed:busy?null:() async{
        if(!form.currentState!.validate())return;
        setState(()=>busy=true);
        try{await widget.repository.addRecord(type,title.text,description.text);if(context.mounted)Navigator.pop(context,true);}
        catch(_){if(mounted)setState(()=>error='Could not save. Try again.');}
        finally{if(mounted)setState(()=>busy=false);}
      },child:Text(busy?'Saving…':'Save sample record'))),
    ])),
  ]));
}

class NoticesScreen extends StatelessWidget{
  const NoticesScreen({super.key,required this.notices});
  final List<Notice> notices;
  @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:const Text('Notifications')),body:ListView(padding:const EdgeInsets.all(20),children:[
    if(notices.isEmpty)const Surface(child:Text('No notifications yet.')),
    ...notices.map((n)=>Padding(padding:const EdgeInsets.only(bottom:10),child:Surface(child:Row(crossAxisAlignment:CrossAxisAlignment.start,children:[
      Icon(n.read?Icons.notifications_none:Icons.notifications_active_outlined,color:blue),const SizedBox(width:12),
      Expanded(child:Column(crossAxisAlignment:CrossAxisAlignment.start,children:[Text(n.title,style:Theme.of(context).textTheme.titleMedium),const SizedBox(height:5),Text(n.message)])),
    ])))),
  ]));
}
class CareAssistant extends StatelessWidget{
  const CareAssistant({super.key});
  @override Widget build(BuildContext context)=>Scaffold(appBar:AppBar(title:const Text('Care assistant')),body:ListView(padding:const EdgeInsets.all(20),children:[
    Text('How can we help?',style:Theme.of(context).textTheme.headlineSmall),const SizedBox(height:10),
    const Text('This is a navigation guide. Medical AI, symptom assessment and diagnosis are not connected.'),const SizedBox(height:20),
    const Surface(padding:EdgeInsets.zero,child:Column(children:[
      ExpansionTile(title:Text('How do I find a doctor?'),children:[Padding(padding:EdgeInsets.all(16),child:Text('Open Doctors from the main navigation. Search by name or select a specialty.'))]),
      ExpansionTile(title:Text('Where are my appointments?'),children:[Padding(padding:EdgeInsets.all(16),child:Text('Open Visits to review status. Demo requests can also be cancelled there.'))]),
      ExpansionTile(title:Text('Where are my medical records?'),children:[Padding(padding:EdgeInsets.all(16),child:Text('Open Records to see available documents. Never enter real medical information into the demo.'))]),
    ])),
  ]));
}
