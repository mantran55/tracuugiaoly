// Layout exported by TINI: a merged date above one or two activity columns.
function readAttendanceGrid(grid) {
    const metadata = grid.slice(0, 5).flat().join(' ').match(/DD-(\d+)-(\d{8})-(\d{8})\s*·\s*(\d+) cột\s*·\s*(\d+) học viên/i);
    const header = grid.findIndex(row => row[0] === 'STT' && row[1] === 'Mã HV');
    if (!metadata || header < 0) throw new Error('Cần dùng phiếu điểm danh Excel xuất từ TINI.');
    const [, classNumber, start, end, columns, count] = metadata;
    const days = new Map();
    let date;
    for (let i = 4; i < 4 + Number(columns); i++) {
        const cell = String(grid[header][i] || '').trim();
        if (cell) {
            const match = /(\d{1,2})\/(\d{1,2})$/.exec(cell);
            if (!match) throw new Error('Tiêu đề ngày không hợp lệ: ' + cell);
            const suffix = match[2].padStart(2,'0') + match[1].padStart(2,'0');
            const candidates = [...new Set([start.slice(0,4), end.slice(0,4)])]
                .map(year => year + suffix).filter(key => key >= start && key <= end);
            if (candidates.length !== 1) throw new Error('Ngày trên phiếu không khớp kỳ điểm danh.');
            date = candidates[0].replace(/^(....)(..)(..)$/, '$1-$2-$3');
        }
        const label = grid[header + 1]?.[i];
        const symbol = label === 'Lễ' ? 'C' : label === 'GL' ? 'G' : '';
        if (!date || !symbol) throw new Error('Không xác định được cột Lễ/GL trên phiếu.');
        if (!days.has(date)) days.set(date, {});
        if (symbol in days.get(date)) throw new Error('Phiếu có cột ngày và loại điểm danh bị trùng.');
        days.get(date)[symbol] = i;
    }
    const dates = [...days].map(([date, cols]) => ({ date, mask: ['C','G'].filter(c => c in cols).join('') }));
    const students = [];
    for (const row of grid.slice(header + 3)) {
        if (!/^\d+$/.test(String(row[0]))) continue;
        const id = String(row[1] ?? '').trim();
        if (!/^\d+$/.test(id)) throw new Error('Thiếu mã học viên tại STT ' + row[0]);
        const marks = dates.map(({date, mask}) => [...mask].filter(c => {
            const value = String(row[days.get(date)[c]] ?? '').trim().toUpperCase();
            if (!['✓','P','V',''].includes(value)) throw new Error('Ký hiệu không hợp lệ tại mã ' + id + ', ngày ' + date);
            return value === '✓';
        }).join(''));
        students.push({id, marks});
    }
    if (!dates.length || !students.length || students.length !== Number(count) || new Set(students.map(s => s.id)).size !== students.length)
        throw new Error('Số học viên không khớp mã phiếu hoặc có mã học viên trùng.');
    return {classId: 'l_' + classNumber, dates, students};
}
