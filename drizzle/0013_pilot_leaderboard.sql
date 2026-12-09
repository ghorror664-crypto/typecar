CREATE INDEX typecar_pilot_leaderboard ON typecar_pilots(score_wpm DESC, best_wpm DESC, id ASC) WHERE runs >= 3 AND score_wpm > 0;
