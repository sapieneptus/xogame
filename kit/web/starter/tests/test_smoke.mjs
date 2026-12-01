// Smoke test for the starter game: it starts, taps and keys make shapes,
// and ten pops cause a celebration.
export default async function (t) {
  const before = await t.grab();
  await t.shot("start");
  t.checkEq(await t.game("shapeCount()"), 0, "The game starts with no shapes");

  await t.tap(t.center());
  await t.wait(0.4);
  t.checkEq(await t.game("shapeCount()"), 1, "One tap makes one shape");
  t.check(await t.difference(before, await t.grab(), t.around(t.center())) > 0.5, "A shape appears where the screen was tapped");

  await t.press("a");
  await t.wait(0.2);
  t.checkEq(await t.game("shapeCount()"), 2, "Pressing a key makes a shape too");

  for (let i = 0; i < 7; i++) {
    await t.tap({ x: 200 + i * 130, y: 300 + (i % 2) * 120 });
    await t.wait(0.12);
  }
  await t.shot("nine_pops");
  t.checkEq(await t.game("state.celebrations"), 0, "No celebration before the tenth pop");

  await t.tap({ x: 1000, y: 450 });
  await t.wait(0.25);
  t.checkEq(await t.game("state.celebrations"), 1, "The tenth pop starts a celebration");
  t.check(await t.game("mascot.isCheering"), "The mascot cheers during the celebration");
  await t.shot("celebration");
}
