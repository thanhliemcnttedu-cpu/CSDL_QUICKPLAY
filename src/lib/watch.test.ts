import { describe, expect, it } from 'vitest';
import * as logic from './sessionLogic';

describe('màn theo dõi lớp (chỉ xem)', () => {
  it('lệnh thăm dò công khai trả đủ dữ liệu để theo dõi, không kèm câu hỏi hay đáp án', () => {
    const s = logic.createSession('123456', 'quiz_1', 'Đề thử', 12, { mode: 'classic_live', music: false, shuffle_questions: false, shuffle_options: false, show_leaderboard: true, power_ups: false });
    const a = logic.joinPlayer(s, 'An', '', undefined, '4A1');
    logic.joinPlayer(s, 'Bình', '', undefined, '4A2');
    const view = logic.pollView(s); // không có player_id: đúng như máy theo dõi gọi
    expect(view.quiz_title).toBe('Đề thử');
    expect(view.question_count).toBe(12);
    expect(view.players.map((p) => p.name).sort()).toEqual(['An', 'Bình']);
    expect(Object.keys(view.players[0]).sort()).toEqual(['answered', 'avatar', 'class_name', 'coins', 'correct', 'current_index', 'finished', 'finished_at', 'joined_at', 'name', 'player_id', 'score']);
    // không lộ bài làm, câu hỏi, vi phạm hay thông tin riêng của một em
    const json = JSON.stringify(view);
    expect(json).not.toContain('answers');
    expect(json).not.toContain('questions');
    expect(view.my_pending).toBeUndefined();
    expect(a.player_id).toBeTruthy();
  });
});
