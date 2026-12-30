import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:vitalis_patient/data.dart';
import 'package:vitalis_patient/main.dart';

void main() {
  test('booking is pending, duplicate rejected, cancellation releases slot', () async {
    final repo = DemoRepository();
    final doctor = DemoRepository.doctors.first;
    final date = DateUtilsLocal.today().add(const Duration(days: 1));
    final time = doctor.slots.first;
    await repo.book(doctor, date, time);
    final first = (await repo.load()).visits.single;
    expect(first.status, 'pending');
    await expectLater(repo.book(doctor, date, time), throwsStateError);
    await repo.cancel(first.id);
    expect((await repo.load()).visits.single.status, 'cancelled');
    await repo.book(doctor, date, time);
    expect((await repo.load()).visits.first.status, 'pending');
    await expectLater(repo.book(doctor, date, 'not a slot'), throwsStateError);
  });

  test('record input is validated and repository copies lists', () async {
    final repo = DemoRepository();
    await expectLater(repo.addRecord('Other', ' ', ''), throwsStateError);
    await repo.addRecord('Other', ' Sample ', ' Note ');
    final result = await repo.load();
    expect(result.records.first.title, 'Sample');
    result.records.clear();
    expect((await repo.load()).records.length, 2);
  });

  testWidgets('narrow home does not overflow', (tester) async {
    tester.view.physicalSize = const Size(320, 720);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(VitalisApp(repository: DemoRepository()));
    await tester.pumpAndSettle();
    expect(find.text('Hello, Alex.'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('mobile primary journey creates and cancels a sample request', (tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(VitalisApp(repository: DemoRepository()));
    await tester.pumpAndSettle();
    expect(find.text('Hello, Alex.'), findsOneWidget);
    await tester.tap(find.text('Find doctors'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('doctor-search')), 'Amina');
    await tester.pumpAndSettle();
    expect(find.text('1 doctor'), findsOneWidget);
    await tester.ensureVisible(find.text('Book visit'));
    await tester.tap(find.text('Book visit'));
    await tester.pumpAndSettle();
    expect(tester.widget<FilledButton>(find.widgetWithText(FilledButton,'Save demo request')).onPressed, isNull);
    await tester.tap(find.text('09:00 AM'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Save demo request'));
    await tester.tap(find.text('Save demo request'));
    await tester.pumpAndSettle();
    expect(find.text('Appointments'), findsOneWidget);
    expect(find.text('PENDING'), findsOneWidget);
    await tester.tap(find.text('Cancel request'));
    await tester.pumpAndSettle();
    await tester.tap(find.widgetWithText(FilledButton,'Cancel request'));
    await tester.pumpAndSettle();
    expect(find.text('CANCELLED'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
