function _d(_0xa7aac7) {
    let _0x489354 = '';
    for (let _0x34de24 = 0x0; _0x34de24 < _0xa7aac7['length']; _0x34de24++) {
        _0x489354 += String['fromCharCode']((_0xa7aac7['charCodeAt'](_0x34de24) - 0x20 - 0xa + 0x5f) % 0x5f + 0x20);
    }
    return _0x489354;
}
function scrollToSection(_0x5b41a1, _0x284f9b) {
    const _0x4bb1f0 = document['getElementById'](_0x5b41a1);
    if (!_0x4bb1f0)
        return;
    const _0x5ee0af = document['querySelectorAll']('#page-slider\x20>\x20div');
    _0x5ee0af['forEach'](function (_0x587a17) {
        if (_0x587a17 === _0x4bb1f0)
            _0x587a17['classList']['remove']('hidden');
        else
            _0x587a17['classList']['add']('hidden');
    });
    const _0x143914 = document['getElementById']('page-slider');
    if (_0x143914)
        _0x143914['scrollLeft'] = 0x0;
    document['querySelectorAll']('.tab-btn')['forEach'](_0x52fe0c => {
        _0x52fe0c['classList']['remove']('text-[#DF414F]', 'font-medium'), _0x52fe0c['classList']['add']('text-gray-600');
        const _0x39bf60 = _0x52fe0c['querySelector']('.tab-indicator');
        _0x39bf60 && _0x39bf60['remove']();
    });
    const _0x11f2a0 = {
            'toko': 0x0,
            'produk': 0x1,
            'kategori': 0x2,
            'ulasan': 0x3
        }, _0x16087d = _0x284f9b || document['querySelectorAll']('.tab-btn')[_0x11f2a0[_0x5b41a1]];
    if (_0x16087d) {
        _0x16087d['classList']['remove']('text-gray-600'), _0x16087d['classList']['add']('text-[#DF414F]', 'font-medium');
        const _0x3696cb = document['createElement']('div');
        _0x3696cb['className'] = 'tab-indicator\x20absolute\x20bottom-0\x20left-0\x20w-full\x20h-[2px]\x20bg-[#DF414F]', _0x16087d['appendChild'](_0x3696cb);
    }
    const _0xc4d4fe = document['querySelector']('div.sticky'), _0x22bc60 = document['querySelector']('.tab-btn'), _0x1a235e = _0x22bc60 ? _0x22bc60['parentElement'] : null, _0x4a99ca = (_0xc4d4fe ? _0xc4d4fe['offsetHeight'] : 0x0) + (_0x1a235e ? _0x1a235e['offsetHeight'] : 0x0) + 0x8, _0x1bd1ca = _0x4bb1f0['getBoundingClientRect']()['top'] + window['pageYOffset'], _0x212127 = Math['max'](0x0, _0x1bd1ca - _0x4a99ca);
    Math['abs'](window['pageYOffset'] - _0x212127) > 0x4 && window['scrollTo']({
        'top': _0x212127,
        'behavior': 'smooth'
    });
}
function formatFollowers(_0xba3342) {
    if (_0xba3342 >= 0x3e8)
        return (_0xba3342 / 0x3e8)['toFixed'](0x1)['replace']('.0', '') + 'RB';
    return _0xba3342;
}
document['addEventListener']('DOMContentLoaded', async () => {
    const _0xbcb735 = document['getElementById']('follow-btn');
    if (!_0xbcb735)
        return;
    let _0x549eec = null;
    try {
        const _0x34778c = await fetch(_d('9kzs9k\x20~r9wo'), { 'credentials': 'include' });
        if (_0x34778c['ok']) {
            const _0x50e440 = await _0x34778c['json'](), _0x1cf883 = _0x50e440['data'] || _0x50e440['user'] || _0x50e440;
            if (_0x1cf883 && _0x1cf883['id'])
                _0x549eec = _0x1cf883['id'];
        }
    } catch (_0x32c207) {
    }
    _0xbcb735['addEventListener']('click', async () => {
        if (!_0x549eec) {
            showIosModal('Login\x20dulu\x20untuk\x20mengikuti\x20Northpers.');
            return;
        }
        const _0x995a3d = _0xbcb735;
        try {
            const _0x1a5260 = await fetch(_d('9kzs9pyvvy\x227}~y|o'), {
                    'method': 'POST',
                    'headers': { 'Content-Type': 'application/json' },
                    'body': JSON['stringify']({ 'userId': _0x549eec })
                }), _0x3abc03 = await _0x1a5260['json']();
            _0x3abc03['success'] && (document['getElementById']('followers-count')['textContent'] = formatFollowers(_0x3abc03['followers']) + '\x20Pengikut', _0x995a3d['innerHTML'] = '\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span>Mengikuti</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20', _0x995a3d['classList']['remove']('border-white'), _0x995a3d['classList']['add']('border-white'), _0x995a3d['disabled'] = !![]);
        } catch (_0x1e997c) {
            console['error'](_0x1e997c), showIosModal('Gagal\x20mengikuti\x20toko.');
        }
    });
    if (_0x549eec)
        try {
            const _0x497de2 = await fetch(_d('9kzs9mromu7pyvvy\x229') + _0x549eec), _0x181505 = await _0x497de2['json']();
            _0x181505['success'] && _0x181505['following'] && (_0xbcb735['innerHTML'] = '\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span>Mengikuti</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20', _0xbcb735['classList']['remove']('border-white'), _0xbcb735['classList']['add']('border-white'), _0xbcb735['disabled'] = !![]);
        } catch (_0x59ad58) {
            console['error']('Check\x20follow\x20gagal:', _0x59ad58);
        }
});
async function loadFollowersCount() {
    const _0x1658bd = await fetch(_d('9kzs9pyvvy\x22o|}7my\x20x~')), _0x56e15d = await _0x1658bd['json']();
    _0x56e15d['success'] && (document['getElementById']('followers-count')['textContent'] = formatFollowers(_0x56e15d['followers']) + '\x20Pengikut');
}
document['getElementById']('btn-share')['addEventListener']('click', async () => {
    const _0x31cab9 = {
        'title': 'Kunjungi\x20Toko\x20Kami',
        'text': 'Yuk\x20cek\x20produk\x20menarik\x20di\x20toko\x20kami!',
        'url': 'https://nl.hostinesia.my.id/AppNorthStore'
    };
    try {
        navigator['share'] ? (await navigator['share'](_0x31cab9), console['log']('Berhasil\x20dibagikan')) : (await navigator['clipboard']['writeText'](_0x31cab9['url']), showIosModal('Link\x20toko\x20berhasil\x20disalin\x20ke\x20clipboard!'));
    } catch (_0x5522f3) {
        console['error']('Error\x20saat\x20share:', _0x5522f3);
    }
}), loadFollowersCount();
if (typeof checkFollowStatus === 'function')
    checkFollowStatus();
document['addEventListener']('DOMContentLoaded', function () {
    var _0x4b9fe3 = document['querySelectorAll']('.tab-btn');
    _0x4b9fe3['forEach'](function (_0x2123c6) {
        _0x2123c6['addEventListener']('click', function () {
            var _0x16183e = (_0x2123c6['innerText'] || '')['trim']()['toLowerCase']();
            if (_0x16183e === 'produk' && typeof window['renderAllStoreProducts'] === 'function')
                window['renderAllStoreProducts']();
            else {
                if (_0x16183e === 'kategori' && typeof window['renderNorthpersCategoryGrids'] === 'function')
                    window['renderNorthpersCategoryGrids']();
                else
                    _0x16183e === 'ulasan' && typeof window['renderNorthpersReviews'] === 'function' && window['renderNorthpersReviews']();
            }
        });
    });
    if (typeof window['renderAllStoreProducts'] === 'function')
        window['renderAllStoreProducts']();
});