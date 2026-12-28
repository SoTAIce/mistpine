// 小修（2026-12-27）：第 6 段没连出推论就走到图书馆门口，提示一次、不拦人
import { describe, expect, it } from 'vitest';
import { CALENDAR_HINT, DEDUCE_HINT, libraryLeaveHint } from '../story/ch2_director';

describe('图书馆门口的提示', () => {
  const f = (...on: string[]) => (x: string) => on.includes(x);
  it('胶片读完、推论没连才提示；缺挂历就说挂历', () => {
    expect(libraryLeaveHint(f(), true)).toBeNull();
    expect(libraryLeaveHint(f('flag_library_microfilm_read'), true)).toBe(DEDUCE_HINT);
    expect(libraryLeaveHint(f('flag_library_microfilm_read'), false)).toBe(CALENDAR_HINT);
    expect(libraryLeaveHint(f('flag_library_microfilm_read', 'flag_deduced_wednesday'), true)).toBeNull();
  });
});
