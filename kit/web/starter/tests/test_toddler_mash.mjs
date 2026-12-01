// A toddler mashing keys and dragging must never break the game.
export default async function (t) {
  await t.mash(40);
  await t.drag({ x: 300, y: 300 }, { x: 900, y: 500 });
  await t.wait(0.5);
  t.check((await t.game("shapeCount()")) > 0, "Mashing and dragging make shapes");
  t.check((await t.game("shapeCount()")) <= 18, "The screen never fills up with more than 18 shapes");
  await t.shot("after_mashing");
}
