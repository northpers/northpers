const _0x201e02 = _0x5dd0;
(function (_0x547cb, _0x2b521e) {
  const _0x52323d = _0x5dd0,
    _0x18e159 = _0x547cb();
  while (!![]) {
    try {
      const _0x36f57c =
        (parseInt(_0x52323d(0x4f8)) / 0x1) *
          (parseInt(_0x52323d(0x486)) / 0x2) +
        -parseInt(_0x52323d(0x559)) / 0x3 +
        parseInt(_0x52323d(0x3d2)) / 0x4 +
        -parseInt(_0x52323d(0x3c4)) / 0x5 +
        -parseInt(_0x52323d(0x3a0)) / 0x6 +
        -parseInt(_0x52323d(0x407)) / 0x7 +
        (-parseInt(_0x52323d(0x45f)) / 0x8) *
          (-parseInt(_0x52323d(0x1e2)) / 0x9);
      if (_0x36f57c === _0x2b521e) break;
      else _0x18e159["push"](_0x18e159["shift"]());
    } catch (_0x546759) {
      _0x18e159["push"](_0x18e159["shift"]());
    }
  }
})(_0x4788, 0x3495c);
function _d(_0x17fcb4) {
  const _0x47840f = _0x5dd0;
  let _0x925b95 = "";
  for (let _0x3952e3 = 0x0; _0x3952e3 < _0x17fcb4["length"]; _0x3952e3++) {
    _0x925b95 += String[_0x47840f(0x229)](
      ((_0x17fcb4[_0x47840f(0x242)](_0x3952e3) - 0x20 - 0xa + 0x5f) % 0x5f) +
        0x20,
    );
  }
  return _0x925b95;
}
function escapeHtml(_0x41fa29) {
  const _0xe46b34 = _0x5dd0;
  if (typeof _0x41fa29 !== "string") return _0x41fa29 || "";
  return _0x41fa29[_0xe46b34(0x477)](/&/g, _0xe46b34(0x3e7))
    [_0xe46b34(0x477)](/</g, _0xe46b34(0x429))
    [_0xe46b34(0x477)](/>/g, "&gt;")
    [_0xe46b34(0x477)](/"/g, _0xe46b34(0x4b1))
    ["replace"](/'/g, _0xe46b34(0x464));
}
let _currentUser = null;
function toggleMobileMenu() {
  const _0x2183db = _0x5dd0,
    _0x3801a1 = document[_0x2183db(0x33a)](_0x2183db(0x2c5));
  _0x3801a1["classList"][_0x2183db(0x16c)](_0x2183db(0x304))
    ? _0x3801a1[_0x2183db(0x33e)][_0x2183db(0x4df)]("hidden")
    : _0x3801a1[_0x2183db(0x33e)][_0x2183db(0x490)](_0x2183db(0x304));
}
async function handleLogout(_0x3e1ca5) {
  const _0x15a39d = _0x5dd0;
  _0x3e1ca5 && _0x3e1ca5["preventDefault"] && _0x3e1ca5[_0x15a39d(0x44b)]();
  try {
    await fetch(_d(_0x15a39d(0x1cf)), {
      method: _0x15a39d(0x571),
      credentials: _0x15a39d(0x49f),
    });
  } catch (_0x8febd1) {}
  localStorage[_0x15a39d(0x234)](STORAGE_KEYS[_0x15a39d(0x4e1)]),
    sessionStorage["clear"](),
    showIosModal(_0x15a39d(0x3f3)),
    setTimeout(() => {
      const _0x2cea00 = _0x15a39d;
      window[_0x2cea00(0x43b)]["href"] = _0x2cea00(0x54c);
    }, 0x1f4);
}
function injectDataToUI(_0x4b00eb) {
  const _0x2496d8 = _0x5dd0;
  if (!_0x4b00eb) return;
  const _0x1743b3 = document[_0x2496d8(0x33a)](_0x2496d8(0x57c));
  if (_0x1743b3)
    _0x1743b3[_0x2496d8(0x21b)] = _0x4b00eb[_0x2496d8(0x431)] || "";
  else {
  }
  const _0x1b91da = document[_0x2496d8(0x33a)](_0x2496d8(0x465));
  if (_0x1b91da) {
    const _0xa54c1e = _0x4b00eb[_0x2496d8(0x505)]
        ? String(_0x4b00eb[_0x2496d8(0x505)])[_0x2496d8(0x53f)]()
        : "",
      _0x2e8929 = _0xa54c1e["match"](/^(\d{4})-(\d{2})-(\d{2})/);
    _0x1b91da["value"] = _0x2e8929
      ? _0x2e8929[0x1] + "-" + _0x2e8929[0x2] + "-" + _0x2e8929[0x3]
      : "";
    if (!_0x1b91da[_0x2496d8(0x525)]) {
      const _0x31521a = new Date(),
        _0x3f5b91 = (_0x3fc487) =>
          String(_0x3fc487)[_0x2496d8(0x329)](0x2, "0");
      _0x1b91da[_0x2496d8(0x525)] =
        _0x31521a[_0x2496d8(0x2d9)]() +
        "-" +
        _0x3f5b91(_0x31521a[_0x2496d8(0x35c)]() + 0x1) +
        "-" +
        _0x3f5b91(_0x31521a[_0x2496d8(0x368)]());
    }
  }
  const _0x330dd4 = document[_0x2496d8(0x55c)](_0x2496d8(0x4af));
  _0x4b00eb[_0x2496d8(0x4af)] && _0x4b00eb[_0x2496d8(0x4af)]["trim"]() !== ""
    ? _0x330dd4["forEach"]((_0x3de06f) => {
        const _0x4da748 = _0x2496d8;
        _0x3de06f[_0x4da748(0x40e)] =
          _0x3de06f[_0x4da748(0x21b)]["toLowerCase"]() ===
          _0x4b00eb[_0x4da748(0x4af)][_0x4da748(0x455)]();
      })
    : _0x330dd4["forEach"]((_0x4ccbf2) => (_0x4ccbf2[_0x2496d8(0x40e)] = ![]));
  if (document["getElementById"](_0x2496d8(0x212))) {
    const _0xaa443c = _0x4b00eb[_0x2496d8(0x568)] || "";
    _0xaa443c
      ? (document[_0x2496d8(0x33a)](_0x2496d8(0x212))[_0x2496d8(0x21b)] =
          "@" + _0xaa443c[_0x2496d8(0x455)]())
      : (document[_0x2496d8(0x33a)](_0x2496d8(0x212))[_0x2496d8(0x21b)] = "");
  }
  document[_0x2496d8(0x33a)](_0x2496d8(0x4d5)) &&
    (document[_0x2496d8(0x33a)](_0x2496d8(0x4d5))["innerText"] =
      _0x4b00eb[_0x2496d8(0x568)] || "");
  document[_0x2496d8(0x33a)]("user-email") &&
    (document[_0x2496d8(0x33a)](_0x2496d8(0x42c))[_0x2496d8(0x21b)] =
      _0x4b00eb["email"] || "");
  if (document["getElementById"](_0x2496d8(0x43e))) {
    if (_0x4b00eb["name"] && _0x4b00eb["name"][_0x2496d8(0x53f)]() !== "")
      document[_0x2496d8(0x33a)](_0x2496d8(0x43e))[_0x2496d8(0x21b)] =
        _0x4b00eb[_0x2496d8(0x466)][_0x2496d8(0x4cf)]();
    else {
      const _0x547aef = _0x4b00eb[_0x2496d8(0x3c3)];
      if (_0x547aef && _0x547aef[_0x2496d8(0x4d0)]("@")) {
        const _0x5ecf7f = _0x547aef[_0x2496d8(0x1c9)]("@")[0x0]
          [_0x2496d8(0x477)](/\./g, "\x20")
          [_0x2496d8(0x4cf)]();
        document["getElementById"](_0x2496d8(0x43e))[_0x2496d8(0x21b)] =
          _0x5ecf7f;
      } else {
        const _0x4be49c = _0x4b00eb[_0x2496d8(0x568)] || _0x2496d8(0x366);
        document[_0x2496d8(0x33a)]("user-fullname")[_0x2496d8(0x21b)] =
          _0x4be49c["toUpperCase"]();
      }
    }
  }
  const _0xe82569 = _0x4b00eb[_0x2496d8(0x1bd)] || _0x4b00eb["createdAt"],
    _0x54cec6 = document[_0x2496d8(0x33a)](_0x2496d8(0x18c));
  if (_0x54cec6) {
    if (_0xe82569)
      try {
        const _0x147332 = new Date(_0xe82569),
          _0x54b4dc = {
            day: _0x2496d8(0x16e),
            month: _0x2496d8(0x16e),
            year: _0x2496d8(0x4e3),
            hour: _0x2496d8(0x16e),
            minute: "2-digit",
            hour12: ![],
          },
          _0x26988e = new Intl[_0x2496d8(0x4a9)](_0x2496d8(0x55a), _0x54b4dc)[
            _0x2496d8(0x4a6)
          ](_0x147332),
          _0x2d5dbd = _0x26988e[_0x2496d8(0x477)](",", "");
        _0x54cec6["innerText"] = _0x2d5dbd;
      } catch (_0x3ed4e9) {
        _0x54cec6[_0x2496d8(0x3f0)] = _0xe82569;
      }
    else _0x54cec6[_0x2496d8(0x3f0)] = "00/00/0000\x2000:00";
  }
  const _0x54b16d = document[_0x2496d8(0x33a)](_0x2496d8(0x425)),
    _0xb82903 = document[_0x2496d8(0x33a)](_0x2496d8(0x322)),
    _0x1334ef =
      _0x4b00eb["avatar"] &&
      _0x4b00eb[_0x2496d8(0x4ba)]["startsWith"](_0x2496d8(0x1ff)),
    _0x1eebe1 =
      _0x4b00eb[_0x2496d8(0x4ba)] &&
      _0x4b00eb[_0x2496d8(0x4ba)] !== "default.png" &&
      !_0x4b00eb[_0x2496d8(0x4ba)]["startsWith"](_0x2496d8(0x1ff));
  let _0x45f07f = "/public/icons/default.png";
  if (_0x1334ef) _0x45f07f = _0x4b00eb[_0x2496d8(0x4ba)];
  else
    _0x1eebe1 && (_0x45f07f = _0x2496d8(0x4a4) + _0x4b00eb[_0x2496d8(0x4ba)]);
  if (_0x54b16d) _0x54b16d["src"] = _0x45f07f;
  if (_0xb82903) _0xb82903[_0x2496d8(0x27e)] = _0x45f07f;
  document[_0x2496d8(0x33a)](_0x2496d8(0x19a)) &&
    (document[_0x2496d8(0x33a)](_0x2496d8(0x19a))[_0x2496d8(0x3f0)] =
      _0x4b00eb[_0x2496d8(0x568)] || _0x2496d8(0x4c5));
  document["getElementById"]("mobile-username-value") &&
    (document[_0x2496d8(0x33a)](_0x2496d8(0x578))["innerText"] = _0x4b00eb[
      _0x2496d8(0x568)
    ]
      ? "@" + _0x4b00eb[_0x2496d8(0x568)]
      : "-");
  document[_0x2496d8(0x33a)](_0x2496d8(0x3c1)) &&
    (document[_0x2496d8(0x33a)](_0x2496d8(0x3c1))[_0x2496d8(0x3f0)] =
      _0x4b00eb[_0x2496d8(0x3c3)] || "-");
  document[_0x2496d8(0x33a)](_0x2496d8(0x206)) &&
    (document[_0x2496d8(0x33a)](_0x2496d8(0x206))[_0x2496d8(0x3f0)] =
      _0x4b00eb[_0x2496d8(0x431)] || "-");
  if (document[_0x2496d8(0x33a)](_0x2496d8(0x4a7))) {
    let _0x50c14b = "";
    if (
      _0x4b00eb[_0x2496d8(0x466)] &&
      _0x4b00eb[_0x2496d8(0x466)][_0x2496d8(0x53f)]() !== ""
    )
      _0x50c14b = _0x4b00eb[_0x2496d8(0x466)];
    else
      _0x4b00eb[_0x2496d8(0x3c3)] &&
      _0x4b00eb[_0x2496d8(0x3c3)]["includes"]("@")
        ? (_0x50c14b = _0x4b00eb[_0x2496d8(0x3c3)]
            [_0x2496d8(0x1c9)]("@")[0x0]
            [_0x2496d8(0x477)](/\./g, "\x20"))
        : (_0x50c14b = _0x4b00eb[_0x2496d8(0x568)] || _0x2496d8(0x4c5));
    document[_0x2496d8(0x33a)](_0x2496d8(0x4a7))[_0x2496d8(0x3f0)] = _0x50c14b;
  }
  const _0x30c993 = document[_0x2496d8(0x33a)]("user-avatar-preview-mobile");
  _0x30c993 && (_0x30c993[_0x2496d8(0x27e)] = _0x45f07f);
}
function loadFallbackData() {
  const _0x26e690 = _0x5dd0;
  injectDataToUI({
    username: _0x26e690(0x4c5),
    email: "",
    fullName: _0x26e690(0x308),
    avatar: _0x26e690(0x381),
  });
}
function populateSettingsUserData() {
  const _0x20db41 = _0x5dd0,
    _0x2465c1 = _currentUser,
    _0x3e6398 = document["getElementById"](_0x20db41(0x23f)),
    _0xae72b = document[_0x20db41(0x33a)](_0x20db41(0x204)),
    _0x1ba87b = document[_0x20db41(0x33a)](_0x20db41(0x2f7));
  if (!_0x3e6398 || !_0xae72b) return;
  if (_0x2465c1) {
    let _0x482287 =
      _0x2465c1[_0x20db41(0x466)] &&
      _0x2465c1["name"][_0x20db41(0x53f)]() !== ""
        ? _0x2465c1[_0x20db41(0x466)]
        : _0x2465c1[_0x20db41(0x3c3)] &&
            _0x2465c1[_0x20db41(0x3c3)][_0x20db41(0x4d0)]("@")
          ? _0x2465c1[_0x20db41(0x3c3)]
              [_0x20db41(0x1c9)]("@")[0x0]
              [_0x20db41(0x477)](/\./g, "\x20")
          : _0x2465c1[_0x20db41(0x568)] || _0x20db41(0x2dd);
    (_0x3e6398[_0x20db41(0x20a)] = _0x482287),
      (_0xae72b[_0x20db41(0x20a)] = _0x2465c1[_0x20db41(0x3c3)] || "-");
    if (_0x1ba87b && _0x2465c1[_0x20db41(0x4ba)]) {
      let _0x5dd934 = _0x2465c1[_0x20db41(0x4ba)][_0x20db41(0x563)](
        _0x20db41(0x22d),
      )
        ? _0x2465c1["avatar"]
        : _0x2465c1[_0x20db41(0x4ba)][_0x20db41(0x563)]("/")
          ? _0x2465c1["avatar"]
          : _0x20db41(0x4a4) + _0x2465c1[_0x20db41(0x4ba)];
      _0x1ba87b[_0x20db41(0x27e)] = _0x5dd934;
    }
  } else {
    const _0x4d512e = _0x3e6398[_0x20db41(0x20a)],
      _0x2133cc = _0xae72b[_0x20db41(0x20a)];
    (_0x4d512e === "Nama\x20Pengguna" || _0x4d512e === "User") &&
      ((_0x3e6398[_0x20db41(0x20a)] = "User"),
      (_0xae72b[_0x20db41(0x20a)] = _0x20db41(0x43f)));
  }
  const _0x1b64b1 = document[_0x20db41(0x33a)](_0x20db41(0x23b));
  if (_0x1b64b1) {
    const _0x4eec8e =
      localStorage["getItem"]("notifications_enabled") !== "false";
    setToggleState(_0x1b64b1, _0x4eec8e);
  }
  const _0x34386a = document["getElementById"](_0x20db41(0x549));
  if (_0x34386a) {
    const _0x18814f =
      localStorage["getItem"]("login_notif_enabled") !== _0x20db41(0x20d);
    setToggleState(_0x34386a, _0x18814f);
  }
  const _0x1b8875 = document[_0x20db41(0x33a)](_0x20db41(0x4f5));
  if (_0x1b8875) {
    const _0x3b0bb3 =
      localStorage[_0x20db41(0x57a)](_0x20db41(0x488)) !== _0x20db41(0x20d);
    setToggleState(_0x1b8875, _0x3b0bb3);
  }
  const _0x3a6545 = document[_0x20db41(0x33a)](_0x20db41(0x378));
  if (_0x3a6545) {
    const _0xbf751a =
      localStorage["getItem"](_0x20db41(0x30d)) === _0x20db41(0x33b);
    setToggleState(_0x3a6545, _0xbf751a);
  }
}
function populateAccountInfo() {
  const _0x3250eb = _0x5dd0,
    _0x226e39 = _currentUser;
  if (!_0x226e39) return;
  const _0x5ada4e = document[_0x3250eb(0x33a)](_0x3250eb(0x16b)),
    _0x1c1353 = document["getElementById"]("ai-username"),
    _0x17601d = document[_0x3250eb(0x33a)](_0x3250eb(0x351)),
    _0x245c9e = document[_0x3250eb(0x33a)]("ai-phone"),
    _0x243f9b = document[_0x3250eb(0x33a)](_0x3250eb(0x34f));
  if (_0x5ada4e) _0x5ada4e["value"] = _0x226e39[_0x3250eb(0x466)] || "";
  if (_0x1c1353)
    _0x1c1353[_0x3250eb(0x21b)] = _0x226e39[_0x3250eb(0x568)] || "";
  if (_0x17601d)
    _0x17601d[_0x3250eb(0x21b)] = _0x226e39[_0x3250eb(0x3c3)] || "";
  if (_0x245c9e) _0x245c9e[_0x3250eb(0x21b)] = _0x226e39["phone"] || "";
  _0x243f9b &&
    _0x226e39[_0x3250eb(0x4ba)] &&
    (_0x243f9b[_0x3250eb(0x27e)] = _0x226e39[_0x3250eb(0x4ba)]["startsWith"](
      _0x3250eb(0x22d),
    )
      ? _0x226e39["avatar"]
      : _0x226e39["avatar"]["startsWith"]("/")
        ? _0x226e39[_0x3250eb(0x4ba)]
        : _0x3250eb(0x4a4) + _0x226e39[_0x3250eb(0x4ba)]);
}
function updateAccountInfo(_0x52f48a) {
  const _0x34259e = _0x5dd0;
  _0x52f48a["preventDefault"]();
  const _0x1c04fd = _0x52f48a[_0x34259e(0x42a)][_0x34259e(0x4b8)](
    _0x34259e(0x1cc),
  );
  _0x1c04fd &&
    ((_0x1c04fd[_0x34259e(0x2cf)] = !![]),
    (_0x1c04fd[_0x34259e(0x20a)] = _0x34259e(0x3f9)));
  const _0x431d8d = {
    name: document[_0x34259e(0x33a)](_0x34259e(0x16b))[_0x34259e(0x21b)],
    username: document["getElementById"]("ai-username")[_0x34259e(0x21b)],
    email: document[_0x34259e(0x33a)](_0x34259e(0x351))[_0x34259e(0x21b)],
    phone: document["getElementById"](_0x34259e(0x3b1))[_0x34259e(0x21b)],
  };
  fetch(_d(_0x34259e(0x317)), {
    method: _0x34259e(0x55b),
    credentials: _0x34259e(0x49f),
    headers: { "Content-Type": _0x34259e(0x518) },
    body: JSON[_0x34259e(0x232)](_0x431d8d),
  })
    [_0x34259e(0x233)](async (_0x1095c2) => {
      const _0x569c2 = _0x34259e;
      if (_0x1095c2["ok"])
        return showIosModal(_0x569c2(0x4dc)), fetchUserData();
      const _0x3ef3a9 = await _0x1095c2["json"]()[_0x569c2(0x21d)](() => ({}));
      throw new Error(_0x3ef3a9[_0x569c2(0x35f)] || _0x569c2(0x48c));
    })
    [_0x34259e(0x21d)]((_0x38f743) => {
      const _0x15e98c = _0x34259e;
      showIosModal(_0x38f743[_0x15e98c(0x35f)] || _0x15e98c(0x321));
    })
    [_0x34259e(0x528)](() => {
      const _0x54309f = _0x34259e;
      _0x1c04fd &&
        ((_0x1c04fd[_0x54309f(0x2cf)] = ![]),
        (_0x1c04fd[_0x54309f(0x20a)] = _0x54309f(0x245)));
    });
}
function previewAiAvatar(_0x56b1a4) {
  const _0x4d8863 = _0x5dd0,
    _0x29059d = _0x56b1a4[_0x4d8863(0x42a)][_0x4d8863(0x289)][0x0];
  if (!_0x29059d) return;
  if (_0x29059d[_0x4d8863(0x2d3)] > 0x100000) {
    showIosModal(_0x4d8863(0x26b)),
      (_0x56b1a4[_0x4d8863(0x42a)][_0x4d8863(0x21b)] = "");
    return;
  }
  const _0x475142 = new FileReader();
  (_0x475142["onload"] = function (_0x3c73bf) {
    const _0x4dd6a = _0x4d8863,
      _0x405e47 = document[_0x4dd6a(0x33a)](_0x4dd6a(0x34f));
    if (_0x405e47)
      _0x405e47[_0x4dd6a(0x27e)] = _0x3c73bf[_0x4dd6a(0x42a)][_0x4dd6a(0x29b)];
    fetch(_d(_0x4dd6a(0x222)), {
      method: _0x4dd6a(0x571),
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON[_0x4dd6a(0x232)]({
        avatar: _0x3c73bf[_0x4dd6a(0x42a)][_0x4dd6a(0x29b)],
      }),
    })
      [_0x4dd6a(0x233)]((_0x47b107) => _0x47b107[_0x4dd6a(0x4d2)]())
      [_0x4dd6a(0x233)]((_0x695362) => {
        const _0x3a868c = _0x4dd6a;
        _0x695362[_0x3a868c(0x3af)] &&
          (_currentUser["avatar"] = _0x3c73bf["target"][_0x3a868c(0x29b)]);
      })
      [_0x4dd6a(0x21d)](() => {});
  }),
    _0x475142[_0x4d8863(0x452)](_0x29059d);
}
async function fetchUserData() {
  const _0x442f51 = _0x5dd0;
  try {
    const _0x347d7b = await fetch(_d("9kzs9k\x20~r9wo"), {
      method: _0x442f51(0x458),
      credentials: _0x442f51(0x49f),
      headers: { "Content-Type": "application/json" },
    });
    if (_0x347d7b["ok"]) {
      const _0x26c8b6 = await _0x347d7b["json"](),
        _0x134091 =
          _0x26c8b6[_0x442f51(0x4ae)] ||
          _0x26c8b6[_0x442f51(0x410)] ||
          _0x26c8b6 ||
          {},
        _0x6cd525 = {
          ..._0x134091,
          username: _0x134091["username"] || _0x442f51(0x366),
          name: _0x134091[_0x442f51(0x466)] || "",
          email: _0x134091[_0x442f51(0x3c3)] || "",
          phone: _0x134091["phone"] || "",
          gender: _0x134091["gender"] || "",
          birth_date: _0x134091[_0x442f51(0x505)] || "",
          avatar: _0x134091[_0x442f51(0x4ba)] || "",
          created_at:
            _0x134091[_0x442f51(0x1bd)] ||
            _0x134091[_0x442f51(0x564)] ||
            new Date()[_0x442f51(0x408)](),
        };
      (_currentUser = _0x6cd525),
        injectDataToUI(_0x6cd525),
        populateSettingsUserData();
    } else loadFallbackData();
  } catch (_0x3db8f2) {
    console[_0x442f51(0x54f)](_0x442f51(0x199)),
      loadFallbackData(),
      populateSettingsUserData();
  }
}
function enableEdit(_0x4f5fb7) {
  const _0x4c172b = _0x5dd0,
    _0x300c13 = document[_0x4c172b(0x33a)](_0x4f5fb7);
  _0x300c13[_0x4c172b(0x326)]("readonly"),
    _0x300c13[_0x4c172b(0x33e)][_0x4c172b(0x4df)](_0x4c172b(0x211)),
    _0x300c13["classList"][_0x4c172b(0x490)]("border-b", _0x4c172b(0x541)),
    _0x300c13[_0x4c172b(0x1f3)]();
}
async function updateUserProfile(_0x292205) {
  const _0x550860 = _0x5dd0;
  _0x292205[_0x550860(0x44b)]();
  const _0x210053 = _0x292205[_0x550860(0x42a)]["querySelector"](
      _0x550860(0x1cc),
    ),
    _0x5ec3d5 = _0x210053 ? _0x210053[_0x550860(0x235)] : _0x550860(0x3d0);
  _0x210053 &&
    ((_0x210053[_0x550860(0x2cf)] = !![]),
    (_0x210053["innerHTML"] = "Saving..."));
  const _0x44829f = document["querySelector"](
      "input[name=\x22gender\x22]:checked",
    )?.[_0x550860(0x21b)],
    _0x1fe892 = document[_0x550860(0x33a)]("user-birthdate"),
    _0x3ceca3 = {
      name: document[_0x550860(0x33a)]("user-fullname")[_0x550860(0x21b)],
      email: document[_0x550860(0x33a)](_0x550860(0x42c))[_0x550860(0x21b)],
      phone: document[_0x550860(0x33a)]("user-phone")["value"],
      gender: _0x44829f,
      birth_date: _0x1fe892 ? _0x1fe892[_0x550860(0x21b)] : "",
    };
  try {
    const _0x340cdb = await fetch(_d(_0x550860(0x317)), {
      method: "PUT",
      credentials: _0x550860(0x49f),
      headers: { "Content-Type": _0x550860(0x518) },
      body: JSON["stringify"](_0x3ceca3),
    });
    if (_0x340cdb["ok"])
      showIosModal("Profile\x20successfully\x20updated!"),
        await fetchUserData();
    else {
      let _0x4a2312 = _0x550860(0x1cb);
      try {
        const _0x22ee61 = await _0x340cdb[_0x550860(0x4d2)]();
        if (_0x22ee61 && _0x22ee61[_0x550860(0x35f)])
          _0x4a2312 = _0x22ee61[_0x550860(0x35f)];
      } catch (_0x5eab32) {}
      showIosModal(_0x4a2312);
    }
  } catch (_0x4b8ffa) {
    console["error"](_0x550860(0x31c), _0x4b8ffa),
      showIosModal(_0x550860(0x3fe));
  } finally {
    _0x210053 &&
      ((_0x210053[_0x550860(0x2cf)] = ![]),
      (_0x210053[_0x550860(0x235)] = _0x5ec3d5));
  }
}
window[_0x201e02(0x41c)]("DOMContentLoaded", () => {
  const _0x17caa9 = _0x201e02,
    _0x435112 = document[_0x17caa9(0x33a)](_0x17caa9(0x48d)),
    _0x1b6559 = document[_0x17caa9(0x33a)](_0x17caa9(0x1fa)),
    _0x4c7df8 = document["getElementById"]("user-avatar-preview"),
    _0x1d2a6e = localStorage[_0x17caa9(0x57a)](STORAGE_KEYS[_0x17caa9(0x4e1)]);
  _0x435112 &&
    _0x1b6559 &&
    (_0x435112[_0x17caa9(0x41c)](_0x17caa9(0x461), () => _0x1b6559["click"]()),
    _0x1b6559["addEventListener"]("change", async (_0x4c9929) => {
      const _0x3693e8 = _0x17caa9,
        _0xbfb43a = _0x4c9929[_0x3693e8(0x42a)][_0x3693e8(0x289)][0x0];
      if (!_0xbfb43a) return;
      if (_0xbfb43a[_0x3693e8(0x2d3)] > 0x100000) {
        showIosModal(_0x3693e8(0x2ce));
        return;
      }
      const _0x3fdcf7 = new FileReader();
      (_0x3fdcf7[_0x3693e8(0x562)] = async (_0x575954) => {
        const _0x35ec47 = _0x3693e8,
          _0x468023 = _0x575954[_0x35ec47(0x42a)]["result"];
        if (_0x4c7df8) _0x4c7df8[_0x35ec47(0x27e)] = _0x468023;
        try {
          const _0x5aa871 = await fetch(_d(_0x35ec47(0x222)), {
              method: _0x35ec47(0x571),
              credentials: _0x35ec47(0x49f),
              headers: { "Content-Type": _0x35ec47(0x518) },
              body: JSON["stringify"]({ avatar: _0x468023 }),
            }),
            _0x30d353 = await _0x5aa871[_0x35ec47(0x4d2)]();
          if (_0x5aa871["ok"] && _0x30d353[_0x35ec47(0x3af)]) {
            if (_currentUser) _currentUser[_0x35ec47(0x4ba)] = _0x468023;
            injectDataToUI({ ...(_currentUser || {}), avatar: _0x468023 });
          } else loadUserProfile();
        } catch (_0x30fdc7) {
          loadUserProfile();
        }
      }),
        _0x3fdcf7["readAsDataURL"](_0xbfb43a);
    }));
});
function updateNavbarWishlistBadge() {
  const _0x3389f2 = _0x201e02;
  window[_0x3389f2(0x4c8)] &&
    typeof WishlistManager[_0x3389f2(0x4b2)] === "function" &&
    WishlistManager[_0x3389f2(0x4b2)]();
}
function _0x5dd0(_0x329d7c, _0x3f707c) {
  _0x329d7c = _0x329d7c - 0x164;
  const _0x478824 = _0x4788();
  let _0x5dd0b5 = _0x478824[_0x329d7c];
  return _0x5dd0b5;
}
function updateWishlistBadgeOnly() {
  updateNavbarWishlistBadge();
}
let addressMap, addressMarker;
function initAddressMap() {
  const _0x400e08 = _0x201e02;
  let _0xaddc5c = -6.4194,
    _0x5d20ef = 107.4589;
  if (
    _currentUser &&
    _currentUser[_0x400e08(0x26e)] &&
    _currentUser[_0x400e08(0x26e)][_0x400e08(0x4d0)](_0x400e08(0x538))
  ) {
    const _0x481baf = _currentUser[_0x400e08(0x26e)][_0x400e08(0x1c9)](
        _0x400e08(0x538),
      )[0x1],
      [_0x665ffb, _0x4602dd] = _0x481baf[_0x400e08(0x1c9)](",");
    _0x665ffb &&
      _0x4602dd &&
      ((_0xaddc5c = parseFloat(_0x665ffb)),
      (_0x5d20ef = parseFloat(_0x4602dd)));
  }
  (addressMap = L[_0x400e08(0x2e8)](_0x400e08(0x3c6), { zoomControl: ![] })[
    _0x400e08(0x4ff)
  ]([_0xaddc5c, _0x5d20ef], 0xf)),
    L["tileLayer"](_0x400e08(0x561), {
      maxZoom: 0x14,
      attribution: _0x400e08(0x1f7),
    })[_0x400e08(0x2ae)](addressMap),
    L[_0x400e08(0x3a3)]
      ["zoom"]({ position: "bottomright" })
      ["addTo"](addressMap),
    (addressMarker = L[_0x400e08(0x504)]([_0xaddc5c, _0x5d20ef], {
      draggable: !![],
    })["addTo"](addressMap)),
    (document[_0x400e08(0x33a)](_0x400e08(0x51c))[_0x400e08(0x21b)] =
      _0xaddc5c),
    (document[_0x400e08(0x33a)](_0x400e08(0x3f7))[_0x400e08(0x21b)] =
      _0x5d20ef),
    addressMarker["on"]("dragend", function (_0x18c9ee) {
      const _0x295f8a = _0x400e08,
        _0x248013 = addressMarker["getLatLng"]();
      (document[_0x295f8a(0x33a)](_0x295f8a(0x51c))[_0x295f8a(0x21b)] =
        _0x248013[_0x295f8a(0x41a)]),
        (document[_0x295f8a(0x33a)](_0x295f8a(0x3f7))[_0x295f8a(0x21b)] =
          _0x248013["lng"]);
    });
}
async function useCurrentLocation() {
  const _0x4d2a4d = _0x201e02;
  if (!(_0x4d2a4d(0x582) in navigator)) {
    showIosModal(_0x4d2a4d(0x58b));
    return;
  }
  const _0x579a72 = document["getElementById"]("btn-use-location"),
    _0x45f627 = document[_0x4d2a4d(0x33a)](_0x4d2a4d(0x342)),
    _0xf844e8 = _0x45f627 ? _0x45f627[_0x4d2a4d(0x20a)] : _0x4d2a4d(0x4bd);
  if (_0x579a72) _0x579a72[_0x4d2a4d(0x2cf)] = !![];
  if (_0x45f627) _0x45f627[_0x4d2a4d(0x20a)] = _0x4d2a4d(0x414);
  const _0x26d233 = () =>
    new Promise((_0x4f2e34, _0x287143) => {
      const _0x31b5ed = _0x4d2a4d;
      navigator[_0x31b5ed(0x582)][_0x31b5ed(0x334)](_0x4f2e34, _0x287143, {
        enableHighAccuracy: !![],
        timeout: 0x3a98,
        maximumAge: 0x7530,
      });
    });
  try {
    const _0x54622c = await _0x26d233(),
      _0x4b26a8 = _0x54622c[_0x4d2a4d(0x236)]["latitude"],
      _0x1ed7b9 = _0x54622c[_0x4d2a4d(0x236)][_0x4d2a4d(0x1f1)];
    addressMap &&
      addressMarker &&
      (addressMap[_0x4d2a4d(0x4ff)]([_0x4b26a8, _0x1ed7b9], 0x11),
      addressMarker["setLatLng"]([_0x4b26a8, _0x1ed7b9]));
    (document[_0x4d2a4d(0x33a)]("addr-latitude")["value"] = _0x4b26a8),
      (document[_0x4d2a4d(0x33a)]("addr-longitude")[_0x4d2a4d(0x21b)] =
        _0x1ed7b9);
    if (_0x45f627) _0x45f627["textContent"] = "Mendapatkan\x20alamat...";
    try {
      const _0x299d98 = await fetch(
        _0x4d2a4d(0x4d4) + _0x4b26a8 + "&lon=" + _0x1ed7b9,
        { headers: { Accept: _0x4d2a4d(0x518) } },
      );
      if (_0x299d98["ok"]) {
        const _0x8467c8 = await _0x299d98[_0x4d2a4d(0x4d2)](),
          _0x150c7d = _0x8467c8[_0x4d2a4d(0x26e)] || {},
          _0x47299b = _0x150c7d["state"] || _0x150c7d[_0x4d2a4d(0x4aa)] || "",
          _0x31e97d =
            _0x150c7d[_0x4d2a4d(0x2b6)] ||
            _0x150c7d["town"] ||
            _0x150c7d[_0x4d2a4d(0x207)] ||
            _0x150c7d[_0x4d2a4d(0x1f4)] ||
            "",
          _0x25be38 =
            _0x150c7d[_0x4d2a4d(0x335)] ||
            _0x150c7d[_0x4d2a4d(0x3ac)] ||
            _0x150c7d[_0x4d2a4d(0x385)] ||
            _0x150c7d["town"] ||
            "",
          _0x4fb641 = _0x150c7d[_0x4d2a4d(0x2f0)] || "",
          _0x340df4 = [_0x150c7d[_0x4d2a4d(0x57b)], _0x150c7d[_0x4d2a4d(0x436)]]
            [_0x4d2a4d(0x21a)](Boolean)
            [_0x4d2a4d(0x24e)]("\x20No.\x20"),
          _0x455fc5 = [
            _0x340df4,
            _0x150c7d[_0x4d2a4d(0x4a1)] ||
              _0x150c7d[_0x4d2a4d(0x343)] ||
              _0x150c7d[_0x4d2a4d(0x478)] ||
              "",
          ]
            [_0x4d2a4d(0x21a)](Boolean)
            [_0x4d2a4d(0x24e)](",\x20"),
          _0x20df3f = (_0x5a7994, _0x39cb90) => {
            const _0x53c366 = _0x4d2a4d,
              _0x1f6365 = document[_0x53c366(0x33a)](_0x5a7994);
            if (_0x1f6365 && _0x39cb90) _0x1f6365[_0x53c366(0x21b)] = _0x39cb90;
          };
        _0x20df3f(_0x4d2a4d(0x2c4), _0x47299b),
          _0x20df3f(_0x4d2a4d(0x26c), _0x31e97d),
          _0x20df3f(_0x4d2a4d(0x2b1), _0x25be38),
          _0x20df3f("addr-kodepos", _0x4fb641),
          _0x20df3f(_0x4d2a4d(0x1dd), _0x455fc5);
        if (_0x45f627) _0x45f627[_0x4d2a4d(0x20a)] = _0x4d2a4d(0x37f);
      } else {
        if (_0x45f627)
          _0x45f627[_0x4d2a4d(0x20a)] =
            "Lokasi\x20didapat,\x20isi\x20alamat\x20manual";
      }
    } catch (_0x40a534) {
      console[_0x4d2a4d(0x241)](_0x4d2a4d(0x293), _0x40a534);
      if (_0x45f627) _0x45f627[_0x4d2a4d(0x20a)] = _0x4d2a4d(0x44e);
    }
  } catch (_0x2a9399) {
    if (_0x2a9399 && _0x2a9399[_0x4d2a4d(0x23a)] === 0x1)
      showIosModal(_0x4d2a4d(0x260));
    else
      _0x2a9399 && _0x2a9399[_0x4d2a4d(0x23a)] === 0x2
        ? showIosModal(_0x4d2a4d(0x309))
        : showIosModal(_0x4d2a4d(0x405));
  } finally {
    if (_0x579a72) _0x579a72["disabled"] = ![];
    setTimeout(() => {
      const _0x54d9e4 = _0x4d2a4d;
      _0x45f627 &&
        _0x45f627[_0x54d9e4(0x20a)] !== _0xf844e8 &&
        (_0x45f627[_0x54d9e4(0x20a)] = _0xf844e8);
    }, 0x1770);
  }
}
const ACCOUNT_TAB_TITLES = {
  profile: _0x201e02(0x20f),
  address: "Address\x20-\x20Northpers",
  password: _0x201e02(0x27d),
  notif: _0x201e02(0x3e0),
  orders: _0x201e02(0x1b4),
  northpay: _0x201e02(0x447),
  northpayTopup: _0x201e02(0x45d),
  northpayHistory: _0x201e02(0x295),
  northpayTransfer: "Transfer\x20NorthPay\x20-\x20Northpers",
  northpaySettings: _0x201e02(0x46d),
  settings: _0x201e02(0x17b),
  accountInfo: _0x201e02(0x40a),
  chatStorage: _0x201e02(0x2c2),
};
function switchAccountTab(_0x1cb9fd) {
  const _0x2416c8 = _0x201e02,
    _0x3907e1 = ACCOUNT_TAB_TITLES[_0x1cb9fd];
  _0x3907e1 && (document[_0x2416c8(0x3b2)] = _0x3907e1);
  const _0x4da9a3 = new URL(window[_0x2416c8(0x43b)]);
  _0x4da9a3[_0x2416c8(0x2fe)]["set"](_0x2416c8(0x1de), _0x1cb9fd),
    history[_0x2416c8(0x3d7)](null, "", _0x4da9a3[_0x2416c8(0x2b3)]());
  const _0x1855ef = document[_0x2416c8(0x33a)]("sidebar-menu-profile"),
    _0x2399be = document[_0x2416c8(0x33a)]("sidebar-menu-address"),
    _0x240e2e = document[_0x2416c8(0x33a)](_0x2416c8(0x196)),
    _0x218dd5 = document["getElementById"](_0x2416c8(0x1b2)),
    _0x239c8d = document[_0x2416c8(0x33a)](_0x2416c8(0x21f)),
    _0x507cbe = document[_0x2416c8(0x33a)](_0x2416c8(0x1e4)),
    _0xc3a096 = document[_0x2416c8(0x33a)]("sidebar-menu-northpayTransfer"),
    _0x5d03ba = document[_0x2416c8(0x33a)]("sidebar-menu-settings"),
    _0x3d1c1a = document[_0x2416c8(0x33a)]("sidebar-menu-chatStorage");
  [
    _0x1855ef,
    _0x2399be,
    _0x240e2e,
    _0x218dd5,
    _0x239c8d,
    _0x507cbe,
    _0xc3a096,
    _0x5d03ba,
    _0x3d1c1a,
  ][_0x2416c8(0x2e9)]((_0x2c021e) => {
    const _0x10bde4 = _0x2416c8;
    _0x2c021e &&
      (_0x2c021e["classList"]["remove"](_0x10bde4(0x1a1), _0x10bde4(0x330)),
      _0x2c021e[_0x10bde4(0x33e)][_0x10bde4(0x4df)]("text-gray-500"),
      _0x2c021e[_0x10bde4(0x33e)][_0x10bde4(0x490)](
        _0x10bde4(0x4f0),
        _0x10bde4(0x3da),
      ));
  });
  const _0x2bcb29 = document["getElementById"](_0x2416c8(0x3c2) + _0x1cb9fd);
  _0x2bcb29 &&
    (_0x2bcb29["classList"][_0x2416c8(0x4df)]("text-gray-500"),
    _0x2bcb29["classList"]["add"](_0x2416c8(0x1a1), _0x2416c8(0x330)));
  const _0x2d3c52 = document["getElementById"](_0x2416c8(0x230)),
    _0x5fda52 = document["getElementById"](_0x2416c8(0x3de)),
    _0x412fac = document[_0x2416c8(0x33a)](_0x2416c8(0x182)),
    _0x561924 = document["getElementById"](_0x2416c8(0x197)),
    _0xe63f71 = document[_0x2416c8(0x33a)]("spa-orders-section"),
    _0x4455bf = document["getElementById"](_0x2416c8(0x4a5)),
    _0x139c64 = document[_0x2416c8(0x33a)](_0x2416c8(0x195)),
    _0x3686be = document[_0x2416c8(0x33a)](_0x2416c8(0x316)),
    _0x2f4022 = document[_0x2416c8(0x33a)](_0x2416c8(0x28b)),
    _0x7dc42c = document[_0x2416c8(0x33a)](_0x2416c8(0x227)),
    _0x320992 = document["getElementById"](_0x2416c8(0x572)),
    _0x4b03e3 = document["getElementById"](_0x2416c8(0x379)),
    _0x2fb72b = document["getElementById"]("spa-account-info-section"),
    _0x198343 = document[_0x2416c8(0x33a)](_0x2416c8(0x2fc));
  [
    _0x2d3c52,
    _0x5fda52,
    _0x412fac,
    _0x561924,
    _0xe63f71,
    _0x4455bf,
    _0x139c64,
    _0x3686be,
    _0x2f4022,
    _0x7dc42c,
    _0x320992,
    _0x4b03e3,
    _0x2fb72b,
    _0x198343,
  ][_0x2416c8(0x2e9)]((_0x3be3cf) => {
    const _0x288581 = _0x2416c8;
    if (_0x3be3cf) _0x3be3cf["classList"][_0x288581(0x490)](_0x288581(0x304));
  });
  if (_0x1cb9fd === _0x2416c8(0x26e) && _0x5fda52)
    _0x5fda52[_0x2416c8(0x33e)][_0x2416c8(0x4df)]("hidden"),
      renderAddressCard();
  else {
    if (_0x1cb9fd === _0x2416c8(0x364) && _0x2d3c52)
      _0x2d3c52["classList"]["remove"](_0x2416c8(0x304));
    else {
      if (_0x1cb9fd === "password" && _0x412fac)
        _0x412fac[_0x2416c8(0x33e)][_0x2416c8(0x4df)]("hidden"),
          refreshSuggestedPassword();
      else {
        if (_0x1cb9fd === _0x2416c8(0x2cb) && _0x561924)
          _0x561924[_0x2416c8(0x33e)][_0x2416c8(0x4df)](_0x2416c8(0x304)),
            markNotifRead(),
            loadNotifications();
        else {
          if (_0x1cb9fd === _0x2416c8(0x22f) && _0xe63f71) {
            _0xe63f71[_0x2416c8(0x33e)][_0x2416c8(0x4df)]("hidden"),
              document[_0x2416c8(0x3df)](_0x2416c8(0x254))["forEach"](
                function (_0x43c5ed) {
                  const _0x416921 = _0x2416c8;
                  _0x43c5ed[_0x416921(0x33e)]["remove"](
                    _0x416921(0x3d1),
                    _0x416921(0x374),
                  ),
                    _0x43c5ed["classList"][_0x416921(0x490)](
                      _0x416921(0x268),
                      _0x416921(0x285),
                    );
                },
              );
            var _0x3b82bc = document["querySelector"](
              ".order-filter[data-filter=\x22" + ordersFilter + "\x22]",
            );
            _0x3b82bc &&
              (_0x3b82bc["classList"][_0x2416c8(0x4df)](
                _0x2416c8(0x268),
                _0x2416c8(0x285),
              ),
              _0x3b82bc["classList"][_0x2416c8(0x490)](
                "border-[#DF414F]",
                _0x2416c8(0x374),
              )),
              loadOrders();
          } else {
            if (_0x1cb9fd === _0x2416c8(0x34b) && _0x4455bf)
              _0x4455bf[_0x2416c8(0x33e)][_0x2416c8(0x4df)](_0x2416c8(0x304)),
                loadNorthpayData();
            else {
              if (_0x1cb9fd === _0x2416c8(0x2d6) && _0x139c64)
                _0x139c64[_0x2416c8(0x33e)]["remove"](_0x2416c8(0x304)),
                  loadNorthpayBalance(),
                  updateTopupSummary();
              else {
                if (_0x1cb9fd === _0x2416c8(0x56f) && _0x3686be)
                  _0x3686be["classList"][_0x2416c8(0x4df)](_0x2416c8(0x304)),
                    loadNorthpayHistorySection(),
                    switchNorthpayHistoryTab(northpayHistoryTab);
                else {
                  if (_0x1cb9fd === _0x2416c8(0x58c) && _0x2f4022)
                    _0x2f4022[_0x2416c8(0x33e)][_0x2416c8(0x4df)]("hidden"),
                      loadTransferSection();
                  else {
                    if (_0x1cb9fd === _0x2416c8(0x467) && _0x7dc42c)
                      _0x7dc42c[_0x2416c8(0x33e)][_0x2416c8(0x4df)](
                        _0x2416c8(0x304),
                      ),
                        loadNorthpaySettings();
                    else {
                      if (_0x1cb9fd === _0x2416c8(0x4b0) && _0x320992)
                        _0x320992[_0x2416c8(0x33e)][_0x2416c8(0x4df)](
                          _0x2416c8(0x304),
                        );
                      else {
                        if (_0x1cb9fd === _0x2416c8(0x24c) && _0x4b03e3)
                          _0x4b03e3[_0x2416c8(0x33e)][_0x2416c8(0x4df)](
                            _0x2416c8(0x304),
                          ),
                            populateSettingsUserData();
                        else {
                          if (_0x1cb9fd === _0x2416c8(0x189) && _0x2fb72b)
                            _0x2fb72b[_0x2416c8(0x33e)][_0x2416c8(0x4df)](
                              _0x2416c8(0x304),
                            ),
                              populateAccountInfo();
                          else
                            _0x1cb9fd === _0x2416c8(0x336) &&
                              _0x198343 &&
                              (_0x198343["classList"][_0x2416c8(0x4df)](
                                _0x2416c8(0x304),
                              ),
                              loadChatStorage());
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
}
window["openChatStorage"] = function () {
  const _0x347b32 = _0x201e02,
    _0x2bfd07 = document[_0x347b32(0x33a)]("chat-widget");
  _0x2bfd07 &&
    _0x2bfd07[_0x347b32(0x33e)][_0x347b32(0x16c)]("scale-0") === ![] &&
    toggleChatWidget(),
    switchAccountTab("chatStorage");
};
function formatBytes(_0x303964) {
  const _0x22d1a0 = _0x201e02;
  if (!_0x303964 && _0x303964 !== 0x0) return "-";
  if (_0x303964 < 0x400) return _0x303964 + "\x20B";
  if (_0x303964 < 0x400 * 0x400)
    return (_0x303964 / 0x400)["toFixed"](0x1) + _0x22d1a0(0x55f);
  return (
    (_0x303964 / (0x400 * 0x400))[_0x22d1a0(0x4bb)](0x2) + _0x22d1a0(0x4d8)
  );
}
function loadChatStorage() {
  const _0x2f917d = _0x201e02,
    _0x39855a = document["getElementById"](_0x2f917d(0x16a));
  if (_0x39855a) _0x39855a["classList"][_0x2f917d(0x4df)](_0x2f917d(0x304));
  typeof window[_0x2f917d(0x404)] === _0x2f917d(0x4ca)
    ? window[_0x2f917d(0x404)]()
        [_0x2f917d(0x233)](function (_0x3aaaf7) {
          const _0xd495c1 = _0x2f917d;
          if (!_0x3aaaf7 || !_0x3aaaf7[_0xd495c1(0x3af)]) {
            showIosModal(_0xd495c1(0x42e));
            return;
          }
          renderChatStorage(_0x3aaaf7[_0xd495c1(0x423)]);
        })
        [_0x2f917d(0x21d)](function () {
          const _0xf51534 = _0x2f917d;
          showIosModal(_0xf51534(0x42e));
        })
    : showIosModal(_0x2f917d(0x36e));
}
function renderChatStorage(_0xae134d) {
  const _0x3e00da = _0x201e02,
    _0x36f5bc = document[_0x3e00da(0x33a)](_0x3e00da(0x30e)),
    _0x601cbf = document[_0x3e00da(0x33a)](_0x3e00da(0x35b)),
    _0x264f8e = document[_0x3e00da(0x33a)](_0x3e00da(0x328));
  if (!_0x36f5bc) return;
  const _0x4d8392 = _0xae134d ? _0xae134d[_0x3e00da(0x575)] : 0x0,
    _0x4f1c88 = _0xae134d ? _0xae134d[_0x3e00da(0x175)] : 0x0,
    _0x5a657c =
      _0xae134d && _0xae134d["limitBytes"]
        ? _0xae134d[_0x3e00da(0x32e)]
        : 0x200000,
    _0x49ff99 =
      _0xae134d && _0xae134d["limitMessages"]
        ? _0xae134d[_0x3e00da(0x3a6)]
        : 0x1f4,
    _0x462667 = Math[_0x3e00da(0x46c)](0x64, (_0x4f1c88 / _0x5a657c) * 0x64),
    _0x4a701f = _0x4d8392 >= _0x49ff99 || _0x4f1c88 >= _0x5a657c;
  (_0x36f5bc[_0x3e00da(0x20a)] = _0x4d8392),
    (_0x601cbf[_0x3e00da(0x20a)] = formatBytes(_0x4f1c88)),
    _0x264f8e &&
      ((_0x264f8e[_0x3e00da(0x2e3)][_0x3e00da(0x1e9)] =
        Math[_0x3e00da(0x525)](0x2, _0x462667) + "%"),
      (_0x264f8e[_0x3e00da(0x27f)] =
        _0x3e00da(0x540) + (_0x4a701f ? "bg-[#DF414F]" : _0x3e00da(0x333))));
}
window[_0x201e02(0x2b9)] = function () {
  const _0x130976 = _0x201e02;
  if (typeof window[_0x130976(0x3ad)] !== _0x130976(0x4ca)) return;
  const _0x16b15b = window[_0x130976(0x192)](_0x130976(0x1d6));
  if (!_0x16b15b) return;
  window[_0x130976(0x3ad)]()
    [_0x130976(0x233)](function (_0x3e5e66) {
      const _0x1a6d5e = _0x130976;
      _0x3e5e66 && _0x3e5e66[_0x1a6d5e(0x3af)]
        ? (renderChatStorage({
            count: 0x0,
            bytes: 0x0,
            limitBytes: 0x200000,
            limitMessages: 0x1f4,
          }),
          showIosModal(_0x1a6d5e(0x35a)))
        : showIosModal(_0x1a6d5e(0x50f));
    })
    [_0x130976(0x21d)](function () {
      showIosModal("Gagal\x20menghapus\x20riwayat\x20chat.");
    });
};
let ordersData = [],
  ordersFilter = _0x201e02(0x387);
function loadOrders() {
  const _0x29a2d8 = _0x201e02,
    _0x3240b5 = document[_0x29a2d8(0x33a)](_0x29a2d8(0x17e));
  _0x3240b5[_0x29a2d8(0x235)] = _0x29a2d8(0x3c7);
  const _0x5b4e64 = _currentUser?.["id"];
  if (!_0x5b4e64) return;
  fetch(_d(_0x29a2d8(0x4cb)) + _0x5b4e64, { credentials: "include" })
    [_0x29a2d8(0x233)]((_0x7f605d) => _0x7f605d[_0x29a2d8(0x4d2)]())
    [_0x29a2d8(0x233)]((_0x41db19) => {
      const _0x1915d9 = _0x29a2d8;
      (ordersData = _0x41db19[_0x1915d9(0x22f)] || []), renderOrders();
    })
    [_0x29a2d8(0x21d)](() => {
      const _0x4b17c2 = _0x29a2d8;
      _0x3240b5[_0x4b17c2(0x235)] = _0x4b17c2(0x1fe);
    });
}
function getOrderStatus(_0x5dd4ea) {
  const _0x21d52b = _0x201e02;
  if (_0x5dd4ea[_0x21d52b(0x3db)] === "cancelled")
    return {
      label: _0x21d52b(0x4e8),
      color: "border-gray-200\x20text-gray-600",
      filter: _0x21d52b(0x209),
    };
  if (_0x5dd4ea[_0x21d52b(0x3db)] === _0x21d52b(0x2ad))
    return {
      label: "Belum\x20Dibayar",
      color: _0x21d52b(0x3ca),
      filter: _0x21d52b(0x2ad),
    };
  if (
    _0x5dd4ea[_0x21d52b(0x34d)] &&
    _0x5dd4ea[_0x21d52b(0x34d)]
      [_0x21d52b(0x455)]()
      [_0x21d52b(0x4d0)](_0x21d52b(0x1d8))
  )
    return {
      label: _0x21d52b(0x545),
      color: _0x21d52b(0x3ca),
      filter: _0x21d52b(0x3af),
    };
  if (
    _0x5dd4ea["delivery_status"] &&
    _0x5dd4ea[_0x21d52b(0x34d)][_0x21d52b(0x455)]()[_0x21d52b(0x4d0)]("dikirim")
  )
    return {
      label: _0x21d52b(0x1ea),
      color: "border-gray-200\x20text-gray-600",
      filter: _0x21d52b(0x4ad),
    };
  return {
    label: _0x21d52b(0x43d),
    color: "border-yellow-500\x20text-yellow-600",
    filter: _0x21d52b(0x25d),
  };
}
function renderOrders() {
  const _0x5195fb = _0x201e02,
    _0x5df751 = document[_0x5195fb(0x33a)]("orders-list"),
    _0x2bdc89 =
      ordersFilter === "all"
        ? ordersData
        : ordersData[_0x5195fb(0x21a)]((_0x793985) => {
            const _0x392a9f = _0x5195fb;
            if (ordersFilter === _0x392a9f(0x2ad))
              return _0x793985[_0x392a9f(0x3db)] === _0x392a9f(0x2ad);
            if (ordersFilter === _0x392a9f(0x209))
              return _0x793985[_0x392a9f(0x3db)] === "cancelled";
            if (ordersFilter === _0x392a9f(0x25d))
              return (
                _0x793985[_0x392a9f(0x3db)] === "success" &&
                (!_0x793985[_0x392a9f(0x34d)] ||
                  (!_0x793985["delivery_status"]
                    ["toLowerCase"]()
                    [_0x392a9f(0x4d0)](_0x392a9f(0x214)) &&
                    !_0x793985["delivery_status"]
                      [_0x392a9f(0x455)]()
                      [_0x392a9f(0x4d0)]("selesai")))
              );
            if (ordersFilter === _0x392a9f(0x4ad))
              return (
                _0x793985[_0x392a9f(0x34d)] &&
                _0x793985[_0x392a9f(0x34d)]
                  [_0x392a9f(0x455)]()
                  [_0x392a9f(0x4d0)](_0x392a9f(0x214))
              );
            if (ordersFilter === _0x392a9f(0x3af))
              return (
                _0x793985["delivery_status"] &&
                _0x793985["delivery_status"]
                  ["toLowerCase"]()
                  [_0x392a9f(0x4d0)](_0x392a9f(0x1d8))
              );
            return !![];
          });
  if (_0x2bdc89["length"] === 0x0) {
    _0x5df751[_0x5195fb(0x235)] =
      "<div\x20class=\x22bg-white\x20border\x20border-gray-200\x20rounded-sm\x20p-6\x20text-center\x22><div\x20class=\x22text-gray-400\x20text-xs\x22>Belum\x20ada\x20pesanan</div></div>";
    return;
  }
  if (
    window[_0x5195fb(0x25b)] &&
    typeof window["OrderManager"][_0x5195fb(0x588)] === _0x5195fb(0x4ca)
  ) {
    _0x5df751[_0x5195fb(0x235)] = window[_0x5195fb(0x25b)]["renderOrderCards"](
      _0x2bdc89,
      ordersData,
    );
    return;
  }
  const _0xf2c133 =
      _currentUser && _currentUser[_0x5195fb(0x26e)]
        ? _currentUser[_0x5195fb(0x26e)]
            [_0x5195fb(0x1c9)](_0x5195fb(0x538))[0x0]
            [_0x5195fb(0x53f)]()
        : "",
    _0x3bff37 =
      _currentUser && _currentUser["name"]
        ? _currentUser[_0x5195fb(0x466)]
        : "",
    _0x287539 =
      _currentUser && _currentUser[_0x5195fb(0x431)]
        ? _currentUser["phone"]
        : "";
  _0x5df751[_0x5195fb(0x235)] = _0x2bdc89[_0x5195fb(0x2e8)]((_0x1bc6a6) => {
    const _0x104f6b = _0x5195fb,
      _0x40d956 = new Date(_0x1bc6a6[_0x104f6b(0x1bd)]),
      _0x2bfac5 = _0x40d956[_0x104f6b(0x580)](_0x104f6b(0x1d3), {
        day: _0x104f6b(0x4e3),
        month: "short",
        year: _0x104f6b(0x4e3),
      }),
      _0x1135cd = getOrderStatus(_0x1bc6a6),
      _0x5f23c7 = [
        { label: _0x104f6b(0x47f), done: !![] },
        {
          label: _0x104f6b(0x43d),
          done:
            _0x1bc6a6[_0x104f6b(0x34d)] &&
            _0x1bc6a6[_0x104f6b(0x34d)]
              [_0x104f6b(0x455)]()
              [_0x104f6b(0x4d0)]("proses"),
        },
        {
          label: _0x104f6b(0x1ea),
          done:
            _0x1bc6a6["delivery_status"] &&
            _0x1bc6a6[_0x104f6b(0x34d)]
              [_0x104f6b(0x455)]()
              [_0x104f6b(0x4d0)](_0x104f6b(0x214)),
        },
        {
          label: _0x104f6b(0x545),
          done:
            _0x1bc6a6[_0x104f6b(0x34d)] &&
            _0x1bc6a6[_0x104f6b(0x34d)]
              [_0x104f6b(0x455)]()
              ["includes"](_0x104f6b(0x1d8)),
        },
      ];
    return (
      "<div\x20class=\x22bg-white\x20border\x20border-gray-200\x20rounded-sm\x22>" +
      _0x104f6b(0x318) +
      _0x104f6b(0x4b3) +
      _0x104f6b(0x401) +
      _0x104f6b(0x494) +
      "</div>" +
      _0x104f6b(0x2bd) +
      _0x1135cd["color"] +
      "\x22>" +
      _0x1135cd[_0x104f6b(0x4d6)] +
      "</span>" +
      _0x104f6b(0x312) +
      (_0x1bc6a6["payment_status"] !== "pending" &&
      _0x1bc6a6[_0x104f6b(0x3db)] !== _0x104f6b(0x209)
        ? _0x104f6b(0x3b9) +
          _0x104f6b(0x3e1) +
          escapeHtml(_0x1bc6a6[_0x104f6b(0x403)]) +
          _0x104f6b(0x51d) +
          _0x104f6b(0x218) +
          "<span\x20class=\x22text-[10px]\x20font-semibold\x20text-gray-700\x20uppercase\x20tracking-wide\x22>Tracking\x20Pengiriman</span>" +
          _0x104f6b(0x272) +
          _0x104f6b(0x312) +
          _0x104f6b(0x259) +
          (_0x3bff37
            ? _0x104f6b(0x30c) +
              escapeHtml(_0x3bff37) +
              _0x104f6b(0x515) +
              (_0x287539 ? "\x20(" + escapeHtml(_0x287539) + ")" : "") +
              "<br>"
            : "") +
          (_0xf2c133 ? escapeHtml(_0xf2c133) : "") +
          (_0x1bc6a6["estimated_arrival"]
            ? _0x104f6b(0x497) +
              escapeHtml(_0x1bc6a6["estimated_arrival"]) +
              _0x104f6b(0x515)
            : "") +
          _0x104f6b(0x312) +
          (_0x1bc6a6[_0x104f6b(0x225)]
            ? "<div\x20class=\x22mt-2\x20text-[10px]\x20bg-white\x20border\x20border-gray-100\x20p-2\x20rounded-sm\x22>" +
              _0x104f6b(0x2fd) +
              _0x104f6b(0x2bf) +
              escapeHtml(_0x1bc6a6[_0x104f6b(0x1b9)] || "-") +
              _0x104f6b(0x510) +
              _0x104f6b(0x383) +
              escapeHtml(_0x1bc6a6["tracking_number"]) +
              _0x104f6b(0x56e) +
              _0x104f6b(0x312) +
              "<div\x20class=\x22mt-1\x22>No.\x20Resi:\x20<b\x20class=\x22text-[#DF414F]\x20tracking-wider\x22>" +
              escapeHtml(_0x1bc6a6[_0x104f6b(0x225)]) +
              _0x104f6b(0x2e2) +
              "</div>"
            : "") +
          _0x104f6b(0x244) +
          _0x104f6b(0x4b4) +
          _0x5f23c7["map"](function (_0x4c03c5) {
            const _0x272f61 = _0x104f6b;
            return (
              _0x272f61(0x47e) +
              (_0x4c03c5[_0x272f61(0x45b)]
                ? _0x272f61(0x587)
                : _0x272f61(0x25a)) +
              "\x22>" +
              _0x4c03c5["label"] +
              _0x272f61(0x515) +
              (_0x4c03c5[_0x272f61(0x4d6)] !== "Selesai"
                ? _0x272f61(0x38b)
                : "")
            );
          })[_0x104f6b(0x24e)]("") +
          _0x104f6b(0x312) +
          _0x104f6b(0x312)
        : "") +
      _0x104f6b(0x1e3) +
      _0x104f6b(0x327) +
      _0x104f6b(0x2af) +
      (_0x1bc6a6["product_image"] || "/public/icons/default.png") +
      _0x104f6b(0x263) +
      "</div>" +
      _0x104f6b(0x1da) +
      "<p\x20class=\x22text-[12px]\x20font-medium\x20text-gray-800\x20leading-4\x20line-clamp-2\x22>" +
      escapeHtml(_0x1bc6a6[_0x104f6b(0x3e8)] || "") +
      _0x104f6b(0x323) +
      "<div\x20class=\x22flex\x20flex-wrap\x20gap-3\x20mt-1\x20text-[10px]\x20text-gray-400\x22>" +
      (_0x1bc6a6[_0x104f6b(0x2ee)]
        ? _0x104f6b(0x485) + escapeHtml(_0x1bc6a6[_0x104f6b(0x2ee)]) + "</span>"
        : "") +
      (_0x1bc6a6["chosen_size"]
        ? "<span>Size\x20" +
          escapeHtml(_0x1bc6a6[_0x104f6b(0x4fe)]) +
          _0x104f6b(0x515)
        : "") +
      _0x104f6b(0x389) +
      (_0x1bc6a6["quantity"] || 0x1) +
      _0x104f6b(0x515) +
      _0x104f6b(0x312) +
      _0x104f6b(0x48a) +
      parseInt(_0x1bc6a6[_0x104f6b(0x1f0)])[_0x104f6b(0x4e4)](
        _0x104f6b(0x1d3),
      ) +
      _0x104f6b(0x323) +
      _0x104f6b(0x312) +
      _0x104f6b(0x312) +
      (_0x1bc6a6[_0x104f6b(0x3db)] === _0x104f6b(0x2ad)
        ? (function () {
            const _0xc6439f = _0x104f6b;
            return (
              _0xc6439f(0x1b1) +
              escapeHtml(_0x1bc6a6["order_id"]) +
              "\x22>" +
              _0xc6439f(0x3a4) +
              "<button\x20onclick=\x22window.retryPayment(\x27" +
              escapeHtml(_0x1bc6a6[_0xc6439f(0x403)]) +
              _0xc6439f(0x28a) +
              "</div>"
            );
          })()
        : "") +
      (_0x1bc6a6[_0x104f6b(0x3db)] === "cancelled"
        ? "<div\x20class=\x22px-3\x20py-2\x20border-t\x20border-gray-100\x20text-center\x20text-[10px]\x20text-red-400\x22>Pesanan\x20dibatalkan</div>"
        : "") +
      (_0x1bc6a6[_0x104f6b(0x3db)] === "success" &&
      _0x1bc6a6[_0x104f6b(0x34d)] &&
      _0x1bc6a6[_0x104f6b(0x34d)]
        [_0x104f6b(0x455)]()
        [_0x104f6b(0x4d0)](_0x104f6b(0x214))
        ? _0x104f6b(0x220) +
          _0x104f6b(0x1ad) +
          escapeHtml(_0x1bc6a6["order_id"]) +
          _0x104f6b(0x527) +
          "</div>"
        : "") +
      (_0x1bc6a6["payment_status"] === "success" &&
      _0x1bc6a6[_0x104f6b(0x34d)] &&
      _0x1bc6a6[_0x104f6b(0x34d)]["toLowerCase"]()["includes"]("selesai")
        ? _0x104f6b(0x377) +
          "<span\x20class=\x22text-[11px]\x20leading-4\x20text-gray-500\x20max-w-[65%]\x20line-clamp-2\x22>" +
          (_0x1bc6a6["reviewed"]
            ? "Terima\x20kasih!\x20Ulasanmu\x20sudah\x20terkirim."
            : "Bagikan\x20pengalamanmu\x20dengan\x20produk\x20ini\x20dan\x20bantu\x20pembeli\x20lainnya:") +
          _0x104f6b(0x515) +
          (_0x1bc6a6["reviewed"]
            ? _0x104f6b(0x4da)
            : _0x104f6b(0x4ef) +
              escapeHtml(_0x1bc6a6[_0x104f6b(0x403)]) +
              _0x104f6b(0x1e8)) +
          _0x104f6b(0x312)
        : "") +
      _0x104f6b(0x312)
    );
  })[_0x5195fb(0x24e)]("");
}
async function confirmOrderReceipt(_0x568d30) {
  const _0x5e910d = _0x201e02;
  try {
    const _0x1217fd = await fetch(_d("9kzs9k\x20~r9y|no|}9myxps|w7|omosz~"), {
        method: _0x5e910d(0x571),
        headers: { "Content-Type": _0x5e910d(0x518) },
        credentials: "include",
        body: JSON[_0x5e910d(0x232)]({ orderId: _0x568d30 }),
      }),
      _0x3e5876 = await _0x1217fd[_0x5e910d(0x4d2)]();
    showIosModal(
      _0x3e5876["message"] ||
        (_0x3e5876[_0x5e910d(0x3af)]
          ? "Pesanan\x20diterima"
          : _0x5e910d(0x2df)),
    );
    if (_0x3e5876[_0x5e910d(0x3af)]) loadOrders();
  } catch (_0x4a600a) {
    showIosModal(_0x5e910d(0x38d));
  }
}
function parseCoordinatesFromAddress(_0x2079a5) {
  const _0xba55a0 = _0x201e02;
  try {
    const _0x4710b1 = String(_0x2079a5 || "")[_0xba55a0(0x1c9)](
      "\x20@Coordinates:",
    )[0x1];
    if (!_0x4710b1) return null;
    const [_0x3a89fa, _0x3a6e65] = _0x4710b1[_0xba55a0(0x1c9)](","),
      _0x52f867 = parseFloat(_0x3a89fa),
      _0x5eeef8 = parseFloat(_0x3a6e65);
    if (isNaN(_0x52f867) || isNaN(_0x5eeef8)) return null;
    return { lat: _0x52f867, lng: _0x5eeef8 };
  } catch (_0x48790a) {
    return null;
  }
}
let trackingMapInstance = null;
function closeTrackingMap() {
  const _0x582e77 = _0x201e02,
    _0x42075b = document[_0x582e77(0x33a)]("tracking-map-root");
  if (_0x42075b) _0x42075b[_0x582e77(0x4df)]();
  if (trackingMapInstance) {
    try {
      trackingMapInstance["remove"]();
    } catch (_0x46012a) {}
    trackingMapInstance = null;
  }
  try {
    document[_0x582e77(0x1e5)]["style"]["overflow"] = "";
  } catch (_0x153941) {}
}
function trackingTimelineHtml(_0x368d7f, _0x56bd1e, _0x466463) {
  const _0x60498c = _0x201e02,
    _0x4422a2 = [];
  _0x4422a2[_0x60498c(0x585)]({
    status: _0x60498c(0x1ec),
    description: _0x60498c(0x50c),
    location: null,
    time: _0x56bd1e || null,
    first: !![],
  }),
    (_0x368d7f || [])[_0x60498c(0x2e9)]((_0x44e061) => {
      const _0x15aeb4 = _0x60498c;
      _0x4422a2[_0x15aeb4(0x585)]({
        status: _0x44e061[_0x15aeb4(0x3b4)],
        description: _0x44e061[_0x15aeb4(0x248)],
        location: _0x44e061[_0x15aeb4(0x43b)],
        time: _0x44e061[_0x15aeb4(0x1bd)],
        first: ![],
      });
    });
  const _0x5bd800 = String(_0x466463[_0x60498c(0x34d)] || "")["toLowerCase"]();
  return (
    _0x5bd800[_0x60498c(0x4d0)](_0x60498c(0x1d8)) &&
      _0x4422a2[_0x60498c(0x585)]({
        status: "Pesanan\x20Selesai",
        description: "Pesanan\x20telah\x20diterima",
        location: null,
        time: null,
        first: ![],
      }),
    _0x4422a2[_0x60498c(0x2e8)]((_0x3f5e3c, _0x484b9f) => {
      const _0x594d4d = _0x60498c,
        _0x2e4cb3 = _0x484b9f === _0x4422a2[_0x594d4d(0x353)] - 0x1;
      return (
        _0x594d4d(0x2a7) +
        (_0x2e4cb3 ? "" : _0x594d4d(0x4d3)) +
        "<div\x20style=\x22width:12px;height:12px;border-radius:50%;flex-shrink:0;margin-top:2px;" +
        (_0x2e4cb3 ? _0x594d4d(0x307) : _0x594d4d(0x38a)) +
        _0x594d4d(0x360) +
        _0x594d4d(0x32d) +
        _0x594d4d(0x2d8) +
        (_0x2e4cb3 ? _0x594d4d(0x266) : _0x594d4d(0x453)) +
        "\x22>" +
        escapeHtml(_0x3f5e3c["status"]) +
        "</div>" +
        (_0x3f5e3c[_0x594d4d(0x248)]
          ? "<div\x20style=\x22font-size:11px;color:#6b7280;margin-top:1px\x22>" +
            escapeHtml(_0x3f5e3c[_0x594d4d(0x248)]) +
            _0x594d4d(0x312)
          : "") +
        (_0x3f5e3c[_0x594d4d(0x43b)]
          ? _0x594d4d(0x1c3) +
            escapeHtml(_0x3f5e3c[_0x594d4d(0x43b)]) +
            _0x594d4d(0x312)
          : "") +
        (_0x3f5e3c[_0x594d4d(0x355)]
          ? "<div\x20style=\x22font-size:10px;color:#9ca3af;margin-top:1px\x22>" +
            new Date(_0x3f5e3c[_0x594d4d(0x355)])[_0x594d4d(0x4e4)](
              _0x594d4d(0x1d3),
              {
                day: _0x594d4d(0x4e3),
                month: _0x594d4d(0x358),
                year: "numeric",
                hour: _0x594d4d(0x16e),
                minute: _0x594d4d(0x16e),
              },
            ) +
            _0x594d4d(0x312)
          : "") +
        _0x594d4d(0x2b7)
      );
    })[_0x60498c(0x24e)]("")
  );
}
function trackingMapHtml(_0x3706a5) {
  const _0x25fc14 = _0x201e02;
  return (
    "<div\x20id=\x22tracking-map-root\x22\x20class=\x22fixed\x20inset-0\x20z-[99999]\x20bg-black/60\x20flex\x20items-end\x20md:items-center\x20justify-center\x22\x20onclick=\x22if(event.target===this)closeTrackingMap()\x22>" +
    _0x25fc14(0x39c) +
    _0x25fc14(0x529) +
    _0x25fc14(0x3fd) +
    _0x25fc14(0x17c) +
    _0x25fc14(0x500) +
    escapeHtml(_0x3706a5[_0x25fc14(0x403)] || "") +
    _0x25fc14(0x323) +
    _0x25fc14(0x312) +
    _0x25fc14(0x4e6) +
    _0x25fc14(0x312) +
    _0x25fc14(0x2d7) +
    _0x25fc14(0x501) +
    escapeHtml(_0x3706a5["tracking_courier"] || "-") +
    _0x25fc14(0x510) +
    _0x25fc14(0x37a) +
    (_0x3706a5[_0x25fc14(0x225)]
      ? _0x25fc14(0x4b6) +
        escapeHtml(_0x3706a5[_0x25fc14(0x225)]) +
        "</b>" +
        _0x25fc14(0x383) +
        escapeHtml(_0x3706a5["tracking_number"]) +
        _0x25fc14(0x3a7)
      : _0x25fc14(0x53a)) +
    (_0x3706a5[_0x25fc14(0x2ff)]
      ? _0x25fc14(0x4fc) +
        escapeHtml(_0x3706a5[_0x25fc14(0x2ff)]) +
        _0x25fc14(0x515)
      : "") +
    _0x25fc14(0x312) +
    _0x25fc14(0x52d) +
    _0x25fc14(0x347) +
    _0x25fc14(0x2e1) +
    _0x25fc14(0x365) +
    _0x25fc14(0x29a) +
    _0x25fc14(0x312) +
    _0x25fc14(0x312) +
    _0x25fc14(0x2b7)
  );
}
const TRACK_OSRM = _0x201e02(0x502),
  TRACK_ROUTE_CACHE = {},
  TRACK_TRUCK_ICON = _0x201e02(0x216);
function trackingRouteKey(_0x5c3a73) {
  const _0xb7dbcf = _0x201e02;
  return _0x5c3a73["map"](
    (_0x718dab) =>
      _0x718dab[0x0][_0xb7dbcf(0x4bb)](0x5) +
      "," +
      _0x718dab[0x1][_0xb7dbcf(0x4bb)](0x5),
  )[_0xb7dbcf(0x24e)](";");
}
async function fetchTrackingRoadRoute(_0x4b6706) {
  const _0x1823ae = _0x201e02;
  if (!_0x4b6706 || _0x4b6706[_0x1823ae(0x353)] < 0x2) return null;
  const _0x58936b = trackingRouteKey(_0x4b6706);
  if (TRACK_ROUTE_CACHE[_0x58936b]) return TRACK_ROUTE_CACHE[_0x58936b];
  const _0x10af17 =
    TRACK_OSRM +
    _0x4b6706[_0x1823ae(0x2e8)](
      (_0x22391b) =>
        _0x22391b[0x1][_0x1823ae(0x4bb)](0x6) +
        "," +
        _0x22391b[0x0][_0x1823ae(0x4bb)](0x6),
    )[_0x1823ae(0x24e)](";") +
    _0x1823ae(0x238);
  try {
    const _0x4ddd3e = await fetch(_0x10af17);
    if (!_0x4ddd3e["ok"]) return null;
    const _0xe208c1 = await _0x4ddd3e[_0x1823ae(0x4d2)]();
    if (!_0xe208c1[_0x1823ae(0x2a9)] || !_0xe208c1["routes"][_0x1823ae(0x353)])
      return null;
    const _0x10e316 = (_0xe208c1[_0x1823ae(0x2a9)][0x0][_0x1823ae(0x499)] ||
      {})[_0x1823ae(0x418)];
    if (!_0x10e316 || _0x10e316["length"] < 0x2) return null;
    const _0x11bd74 = _0x10e316[_0x1823ae(0x2e8)]((_0x4337cf) => [
      _0x4337cf[0x1],
      _0x4337cf[0x0],
    ]);
    return (TRACK_ROUTE_CACHE[_0x58936b] = _0x11bd74), _0x11bd74;
  } catch (_0x7d7a7c) {
    return null;
  }
}
function truckIconHtml() {
  const _0x1f0e0f = _0x201e02;
  return _0x1f0e0f(0x482) + TRACK_TRUCK_ICON + _0x1f0e0f(0x46b);
}
async function drawTrackingMap(_0x58c76d, _0x4f5ee8, _0x462df1) {
  const _0x39da1d = _0x201e02,
    _0x37a86a = document[_0x39da1d(0x33a)](_0x39da1d(0x1a5)),
    _0x3591ac = parseCoordinatesFromAddress(_0x58c76d["shipping_address"]),
    _0x3e6c22 = [];
  if (_0x462df1)
    _0x3e6c22[_0x39da1d(0x585)]({
      lat: _0x462df1[_0x39da1d(0x41a)],
      lng: _0x462df1[_0x39da1d(0x2fa)],
      kind: "origin",
      label: _0x39da1d(0x57f),
    });
  (_0x4f5ee8 || [])[_0x39da1d(0x2e9)]((_0xa61ade, _0x5f3cf2) => {
    const _0x2324b8 = _0x39da1d;
    if (
      _0xa61ade[_0x2324b8(0x41a)] != null &&
      _0xa61ade[_0x2324b8(0x2fa)] != null
    )
      _0x3e6c22[_0x2324b8(0x585)]({
        lat: Number(_0xa61ade[_0x2324b8(0x41a)]),
        lng: Number(_0xa61ade[_0x2324b8(0x2fa)]),
        kind: "event",
        index: _0x5f3cf2 + 0x1,
        label: _0xa61ade[_0x2324b8(0x3b4)],
        location: _0xa61ade["location"],
        time: _0xa61ade["created_at"],
      });
  });
  if (_0x3591ac)
    _0x3e6c22[_0x39da1d(0x585)]({
      lat: _0x3591ac[_0x39da1d(0x41a)],
      lng: _0x3591ac[_0x39da1d(0x2fa)],
      kind: _0x39da1d(0x265),
      label: _0x39da1d(0x35d),
    });
  if (_0x3e6c22[_0x39da1d(0x353)] === 0x0) {
    _0x37a86a[_0x39da1d(0x235)] = _0x39da1d(0x49b);
    return;
  }
  const _0x40e98f = L[_0x39da1d(0x2e8)](_0x37a86a, { zoomControl: ![] });
  L[_0x39da1d(0x269)](_0x39da1d(0x561), {
    maxZoom: 0x14,
    attribution: _0x39da1d(0x1f7),
  })[_0x39da1d(0x2ae)](_0x40e98f),
    L[_0x39da1d(0x3a3)]
      ["zoom"]({ position: _0x39da1d(0x4b7) })
      [_0x39da1d(0x2ae)](_0x40e98f),
    (trackingMapInstance = _0x40e98f);
  const _0x4d9764 = _0x3e6c22["map"]((_0x4bc6cb) => [
    _0x4bc6cb[_0x39da1d(0x41a)],
    _0x4bc6cb[_0x39da1d(0x2fa)],
  ]);
  let _0x7a9ccb = -0x1;
  _0x3e6c22["forEach"]((_0x5a6aa0, _0x1ca622) => {
    const _0x45ae8e = _0x39da1d;
    if (_0x5a6aa0[_0x45ae8e(0x547)] === "event") _0x7a9ccb = _0x1ca622;
  }),
    _0x3e6c22[_0x39da1d(0x2e9)]((_0x4a470d, _0x4e097a) => {
      const _0x45d893 = _0x39da1d;
      if (
        _0x4a470d[_0x45d893(0x547)] === _0x45d893(0x395) &&
        _0x4e097a === _0x7a9ccb
      ) {
        const _0x2fde8c = L["divIcon"]({
          html: truckIconHtml(),
          className: "",
          iconSize: [0x10, 0x10],
          iconAnchor: [0x8, 0x8],
        });
        L[_0x45d893(0x504)]([_0x4a470d["lat"], _0x4a470d["lng"]], {
          icon: _0x2fde8c,
          zIndexOffset: 0x3e8,
        })
          [_0x45d893(0x2ae)](_0x40e98f)
          [_0x45d893(0x369)](
            _0x45d893(0x324) +
              escapeHtml(_0x4a470d[_0x45d893(0x4d6)]) +
              _0x45d893(0x4a3) +
              (_0x4a470d[_0x45d893(0x43b)]
                ? _0x45d893(0x439) + escapeHtml(_0x4a470d[_0x45d893(0x43b)])
                : "") +
              (_0x4a470d["time"]
                ? _0x45d893(0x2c0) +
                  new Date(_0x4a470d["time"])[_0x45d893(0x4e4)](
                    _0x45d893(0x1d3),
                    {
                      day: _0x45d893(0x4e3),
                      month: _0x45d893(0x358),
                      hour: _0x45d893(0x16e),
                      minute: _0x45d893(0x16e),
                    },
                  ) +
                  _0x45d893(0x515)
                : ""),
          );
        return;
      }
      let _0xaf871 = null;
      if (_0x4a470d[_0x45d893(0x547)] === _0x45d893(0x178))
        _0xaf871 = _0x45d893(0x170);
      else
        _0x4a470d[_0x45d893(0x547)] === "dest"
          ? (_0xaf871 = _0x45d893(0x3a5))
          : (_0xaf871 =
              "<div\x20style=\x22background:#DF414F;border:2px\x20solid\x20#fff;border-radius:50%;width:18px;height:18px;color:#fff;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0\x201px\x204px\x20rgba(223,65,79,.3)\x22>" +
              _0x4a470d["index"] +
              _0x45d893(0x312));
      const _0x50a073 = L[_0x45d893(0x3f5)]({
        html: _0xaf871,
        className: "",
        iconSize: [0x12, 0x12],
        iconAnchor: [0x9, 0x9],
      });
      L[_0x45d893(0x504)](
        [_0x4a470d[_0x45d893(0x41a)], _0x4a470d[_0x45d893(0x2fa)]],
        { icon: _0x50a073 },
      )
        [_0x45d893(0x2ae)](_0x40e98f)
        [_0x45d893(0x369)](
          _0x45d893(0x324) +
            escapeHtml(_0x4a470d["label"]) +
            "</b>" +
            (_0x4a470d[_0x45d893(0x43b)]
              ? "<br>" + escapeHtml(_0x4a470d[_0x45d893(0x43b)])
              : ""),
        );
    });
  let _0x85655a = [];
  function _0xb7edca(_0x22ce6d) {
    const _0x363457 = _0x39da1d;
    _0x85655a[_0x363457(0x2e9)]((_0x1d068b) =>
      _0x40e98f["removeLayer"](_0x1d068b),
    ),
      (_0x85655a = [
        L[_0x363457(0x3f8)](_0x22ce6d, {
          color: _0x363457(0x266),
          weight: 0x4,
          opacity: 0x1,
          lineJoin: _0x363457(0x3d5),
        }),
      ]),
      _0x85655a[_0x363457(0x2e9)]((_0x24c9d6) =>
        _0x24c9d6[_0x363457(0x2ae)](_0x40e98f),
      );
  }
  if (_0x4d9764["length"] >= 0x2) {
    _0x40e98f[_0x39da1d(0x29c)](L["latLngBounds"](_0x4d9764)["pad"](0.25)),
      _0xb7edca(_0x4d9764);
    const _0x43f3cd = await fetchTrackingRoadRoute(_0x4d9764);
    _0x43f3cd &&
      trackingMapInstance === _0x40e98f &&
      (_0xb7edca(_0x43f3cd),
      _0x40e98f[_0x39da1d(0x29c)](
        L["latLngBounds"](_0x43f3cd)[_0x39da1d(0x249)](0.2),
      ));
  } else _0x40e98f[_0x39da1d(0x29c)](L["latLngBounds"](_0x4d9764)["pad"](0.6));
  _0x40e98f["whenReady"](function () {
    setTimeout(function () {
      const _0xb7ae5b = _0x5dd0;
      _0x40e98f[_0xb7ae5b(0x33f)]();
    }, 0x3c),
      setTimeout(function () {
        const _0x3f23c7 = _0x5dd0;
        _0x40e98f[_0x3f23c7(0x33f)]();
      }, 0x12c);
  });
}
async function openTrackingMap(_0x1d4bd2) {
  const _0x549176 = _0x201e02;
  try {
    const _0x138e82 = window[_0x549176(0x556)]?.(_0x1d4bd2),
      _0x2aced6 = await fetch(
        _d(_0x549176(0x22c)) + encodeURIComponent(_0x1d4bd2),
        {
          credentials: _0x549176(0x49f),
          headers: _0x138e82 ? { "X-Guest-Order-Token": _0x138e82 } : {},
        },
      ),
      _0x15c54d = await _0x2aced6[_0x549176(0x4d2)]();
    if (!_0x15c54d[_0x549176(0x3af)]) {
      showIosModal(_0x15c54d[_0x549176(0x35f)] || _0x549176(0x40c));
      return;
    }
    const _0x5b850c = _0x15c54d[_0x549176(0x440)] || {},
      _0x11b23c = _0x15c54d[_0x549176(0x31a)] || [],
      _0x1a47e3 = _0x15c54d["origin"] || null,
      _0x1a7c8b = document[_0x549176(0x325)](_0x549176(0x51a));
    (_0x1a7c8b["id"] = _0x549176(0x43a)),
      document["body"][_0x549176(0x223)](_0x1a7c8b),
      (_0x1a7c8b["innerHTML"] = trackingMapHtml(_0x5b850c)),
      (document["body"]["style"]["overflow"] = _0x549176(0x304)),
      (document[_0x549176(0x33a)](_0x549176(0x507))[_0x549176(0x235)] =
        trackingTimelineHtml(_0x11b23c, _0x5b850c["created_at"], _0x5b850c)),
      setTimeout(() => drawTrackingMap(_0x5b850c, _0x11b23c, _0x1a47e3), 0x32);
  } catch (_0x2525e6) {
    console[_0x549176(0x416)](_0x2525e6), showIosModal(_0x549176(0x40c));
  }
}
function _d2(_0x3ce161) {
  const _0x3eb62f = _0x201e02;
  let _0x5e37be = "";
  for (
    let _0x23b5ba = 0x0;
    _0x23b5ba < _0x3ce161[_0x3eb62f(0x353)];
    _0x23b5ba++
  ) {
    _0x5e37be += String[_0x3eb62f(0x229)](
      ((_0x3ce161[_0x3eb62f(0x242)](_0x23b5ba) - 0x20 - 0xa + 0x5f) % 0x5f) +
        0x20,
    );
  }
  return _0x5e37be;
}
let reviewSpaState = {
  orderId: null,
  items: [],
  deliveryRating: 0x0,
  currentIndex: 0x0,
  pendingUploads: {},
  submitting: ![],
  reviewCodes: {},
  prevUrl: "",
  prevTitle: "",
};
function genReviewCode() {
  const _0x496f93 = _0x201e02;
  let _0x3fc4c4 = "";
  const _0x404837 = _0x496f93(0x42d);
  for (let _0x59216f = 0x0; _0x59216f < 0x6; _0x59216f++)
    _0x3fc4c4 +=
      _0x404837[
        Math[_0x496f93(0x16f)](Math[_0x496f93(0x39a)]() * _0x404837["length"])
      ];
  return _0x496f93(0x4ed) + _0x3fc4c4;
}
function applyReviewSpaUrl() {
  const _0x4af428 = _0x201e02,
    _0x4d4fb1 = reviewSpaState,
    _0x28b3f9 = _0x4d4fb1[_0x4af428(0x4db)][_0x4d4fb1[_0x4af428(0x4cc)]];
  if (!_0x28b3f9) return;
  const _0x14ee11 =
    _0x4d4fb1[_0x4af428(0x16d)][String(_0x28b3f9["productId"])] ||
    (_0x4d4fb1[_0x4af428(0x16d)][String(_0x28b3f9["productId"])] =
      genReviewCode());
  try {
    history[_0x4af428(0x3d7)](
      { reviewSpa: !![] },
      "",
      _0x4af428(0x1aa) +
        encodeURIComponent(_0x28b3f9[_0x4af428(0x2a3)]) +
        "/" +
        _0x14ee11,
    );
  } catch (_0x32af5b) {}
  document[_0x4af428(0x3b2)] = _0x4af428(0x33c);
}
function openReviewSpa(_0x537913) {
  const _0x3d39e8 = _0x201e02;
  fetch(
    _d(_0x3d39e8(0x2f4))[_0x3d39e8(0x477)](_0x3d39e8(0x557), _0x537913 + "/"),
    { credentials: "include" },
  )
    [_0x3d39e8(0x233)]((_0x1b9966) => _0x1b9966[_0x3d39e8(0x4d2)]())
    [_0x3d39e8(0x233)](async (_0x50d98d) => {
      const _0x384862 = _0x3d39e8;
      if (!_0x50d98d[_0x384862(0x3af)]) {
        showIosModal(
          _0x50d98d[_0x384862(0x35f)] || "Tidak\x20bisa\x20membuka\x20ulasan",
        );
        return;
      }
      (reviewSpaState = {
        orderId: _0x50d98d[_0x384862(0x1c8)],
        items: _0x50d98d[_0x384862(0x4db)],
        deliveryRating: _0x50d98d["deliveryRating"] || 0x0,
        currentIndex: 0x0,
        pendingUploads: {},
        submitting: ![],
        reviewCodes: {},
        prevUrl: location[_0x384862(0x349)] + location[_0x384862(0x543)],
        prevTitle: document[_0x384862(0x3b2)],
      }),
        await loadSpaProducts(),
        renderReviewSpa();
    })
    [_0x3d39e8(0x21d)](() => showIosModal(_0x3d39e8(0x52e)));
}
async function loadSpaProducts() {
  const _0x2ef38b = _0x201e02,
    _0x4d479c = window["northlineCatalog"] || [],
    _0x389c3e = {};
  (_0x4d479c["products"] || [])[_0x2ef38b(0x2e9)]((_0x53221d) => {
    _0x389c3e[String(_0x53221d["id"])] = _0x53221d;
  }),
    reviewSpaState["items"][_0x2ef38b(0x2e9)]((_0x1125cf) => {
      const _0x1b2301 = _0x2ef38b,
        _0x4b10cd = _0x389c3e[String(_0x1125cf[_0x1b2301(0x2a3)])];
      _0x4b10cd &&
        ((_0x1125cf["productName"] =
          _0x4b10cd[_0x1b2301(0x466)] || _0x1125cf[_0x1b2301(0x1f2)]),
        (_0x1125cf["productImage"] =
          (_0x4b10cd["thumbs"] && _0x4b10cd[_0x1b2301(0x1be)][0x0]) ||
          (_0x4b10cd["images"] && _0x4b10cd[_0x1b2301(0x37b)][0x0]) ||
          _0x1125cf["productImage"]));
    });
}
function reviewSpaContainer() {
  const _0x51f614 = _0x201e02;
  let _0x1d1601 = document["getElementById"](_0x51f614(0x44c));
  return (
    !_0x1d1601 &&
      ((_0x1d1601 = document[_0x51f614(0x325)](_0x51f614(0x51a))),
      (_0x1d1601["id"] = "review-spa-root"),
      document[_0x51f614(0x1e5)][_0x51f614(0x223)](_0x1d1601)),
    _0x1d1601
  );
}
function renderReviewSpa() {
  const _0x1981f4 = _0x201e02,
    _0x10dc09 = reviewSpaState,
    _0x586740 = _0x10dc09[_0x1981f4(0x4db)][_0x10dc09["currentIndex"]],
    _0x10f2df = reviewSpaContainer(),
    _0x3f000d = (_0x10dc09[_0x1981f4(0x2a2)][_0x586740["productId"]] || [])[
      "slice"
    ](0x0, 0x3);
  applyReviewSpaUrl(),
    (_0x10f2df[_0x1981f4(0x235)] =
      _0x1981f4(0x2f5) +
      _0x1981f4(0x4f9) +
      _0x1981f4(0x508) +
      _0x1981f4(0x468) +
      _0x1981f4(0x569) +
      _0x1981f4(0x3a8) +
      _0x1981f4(0x544) +
      (_0x10dc09[_0x1981f4(0x4cc)] + 0x1) +
      _0x1981f4(0x438) +
      _0x10dc09[_0x1981f4(0x4db)][_0x1981f4(0x353)] +
      "</p>" +
      "</div>" +
      "<div\x20class=\x22w-10\x22></div>" +
      _0x1981f4(0x312) +
      _0x1981f4(0x4ce) +
      _0x1981f4(0x3eb) +
      _0x1981f4(0x1d7) +
      "<img\x20src=\x22" +
      (_0x586740[_0x1981f4(0x2e4)] || _0x1981f4(0x1f5)) +
      "\x22\x20class=\x22w-full\x20h-full\x20object-cover\x22>" +
      _0x1981f4(0x312) +
      "<div\x20class=\x22min-w-0\x22>" +
      "<p\x20class=\x22text-[12px]\x20font-medium\x20text-gray-800\x20leading-4\x20line-clamp-2\x22>" +
      escapeHtml(_0x586740[_0x1981f4(0x1f2)] || "") +
      _0x1981f4(0x323) +
      "<p\x20class=\x22text-[10px]\x20text-gray-400\x20mt-1\x22>" +
      (_0x586740[_0x1981f4(0x30b)]
        ? _0x1981f4(0x3dd) +
          escapeHtml(_0x586740[_0x1981f4(0x30b)]) +
          "\x20·\x20"
        : "") +
      (_0x586740[_0x1981f4(0x38f)]
        ? _0x1981f4(0x566) + escapeHtml(_0x586740["chosenSize"])
        : "") +
      _0x1981f4(0x3be) +
      _0x586740[_0x1981f4(0x2d4)] +
      _0x1981f4(0x323) +
      _0x1981f4(0x312) +
      _0x1981f4(0x312) +
      _0x1981f4(0x45e) +
      renderStarRow(_0x1981f4(0x36a), _0x1981f4(0x203), 0x0) +
      renderStarRow("Ukuran", _0x1981f4(0x3ed), 0x0) +
      renderStarRow(_0x1981f4(0x367), _0x1981f4(0x277), 0x0) +
      "</div>" +
      _0x1981f4(0x191) +
      _0x1981f4(0x4e2) +
      _0x1981f4(0x49a) +
      _0x3f000d[_0x1981f4(0x2e8)](
        (_0x53fb0c, _0x3bb96b) =>
          _0x1981f4(0x17d) +
          _0x1981f4(0x2af) +
          _0x53fb0c +
          _0x1981f4(0x240) +
          _0x1981f4(0x3b0) +
          escapeHtml(_0x586740[_0x1981f4(0x2a3)]) +
          "\x27," +
          _0x3bb96b +
          _0x1981f4(0x4fa) +
          _0x1981f4(0x312),
      )[_0x1981f4(0x24e)]("") +
      (_0x3f000d[_0x1981f4(0x353)] < 0x3
        ? _0x1981f4(0x534) +
          _0x1981f4(0x2c1) +
          "<input\x20type=\x22file\x22\x20accept=\x22image/jpeg,image/png,image/gif,image/webp\x22\x20class=\x22hidden\x22\x20onchange=\x22uploadReviewPhoto(event,\x27" +
          escapeHtml(_0x586740["productId"]) +
          "\x27)\x22>" +
          _0x1981f4(0x243)
        : "") +
      "</div>" +
      _0x1981f4(0x312) +
      _0x1981f4(0x29e) +
      "<div\x20class=\x22text-[10px]\x20font-bold\x20text-gray-500\x20uppercase\x20mb-2\x22>Penjelasan</div>" +
      _0x1981f4(0x1bf) +
      _0x1981f4(0x312) +
      (_0x10dc09[_0x1981f4(0x4cc)] === 0x0
        ? _0x1981f4(0x191) +
          "<div\x20class=\x22text-[10px]\x20font-bold\x20text-gray-500\x20uppercase\x20mb-2\x22>Rating\x20Pengiriman\x20<span\x20class=\x22text-gray-300\x22>(kurir\x20&\x20packing)</span></div>" +
          "<div\x20class=\x22flex\x20gap-1\x20mb-2\x22\x20id=\x22spa-delivery-rating\x22>" +
          starButtonsHtml("spa-delivery-rating", _0x10dc09[_0x1981f4(0x350)]) +
          _0x1981f4(0x312) +
          (_0x586740[_0x1981f4(0x491)] ||
          _0x586740[_0x1981f4(0x36d)] ||
          _0x586740[_0x1981f4(0x31b)] ||
          _0x586740["estimatedArrival"]
            ? _0x1981f4(0x479) +
              (_0x586740["trackingCourier"]
                ? _0x1981f4(0x1d5) +
                  escapeHtml(_0x586740[_0x1981f4(0x491)]) +
                  _0x1981f4(0x2da)
                : "") +
              (_0x586740[_0x1981f4(0x36d)]
                ? "<div\x20class=\x22flex\x20items-center\x20gap-1\x22><span\x20class=\x22font-medium\x20text-gray-600\x20w-20\x22>Resi:</span><span\x20class=\x22font-mono\x22>" +
                  escapeHtml(_0x586740[_0x1981f4(0x36d)]) +
                  _0x1981f4(0x2da)
                : "") +
              (_0x586740[_0x1981f4(0x31b)]
                ? "<div\x20class=\x22flex\x20items-center\x20gap-1\x22><span\x20class=\x22font-medium\x20text-gray-600\x20w-20\x22>Dikirim:</span><span>" +
                  formatDateOnly(_0x586740[_0x1981f4(0x31b)]) +
                  _0x1981f4(0x2da)
                : "") +
              (_0x586740[_0x1981f4(0x456)]
                ? "<div\x20class=\x22flex\x20items-center\x20gap-1\x22><span\x20class=\x22font-medium\x20text-gray-600\x20w-20\x22>Est.\x20Tiba:</span><span>" +
                  formatDateOnly(_0x586740["estimatedArrival"]) +
                  _0x1981f4(0x2da)
                : "") +
              _0x1981f4(0x312)
            : "") +
          _0x1981f4(0x312)
        : "") +
      _0x1981f4(0x312) +
      _0x1981f4(0x52a) +
      _0x1981f4(0x537) +
      _0x1981f4(0x20e) +
      _0x1981f4(0x312) +
      (_0x10dc09[_0x1981f4(0x4cc)] > 0x0 ? _0x1981f4(0x286) : "<span></span>") +
      _0x1981f4(0x4c0) +
      _0x1981f4(0x312) +
      _0x1981f4(0x312) +
      _0x1981f4(0x312));
}
function renderStarRow(_0x31aa66, _0x9afe7c, _0x111f12) {
  const _0x5b9762 = _0x201e02;
  return (
    "<div\x20class=\x22flex\x20items-center\x20justify-between\x22>" +
    _0x5b9762(0x567) +
    _0x31aa66 +
    _0x5b9762(0x515) +
    "<div\x20class=\x22flex\x20gap-1\x22\x20id=\x22" +
    _0x9afe7c +
    "\x22>" +
    starButtonsHtml(_0x9afe7c, _0x111f12) +
    _0x5b9762(0x312) +
    _0x5b9762(0x312)
  );
}
function starButtonsHtml(_0xe37bb9, _0x11389f) {
  const _0x216ff0 = _0x201e02;
  let _0x219cef = "";
  for (let _0x58f150 = 0x1; _0x58f150 <= 0x5; _0x58f150++) {
    _0x219cef +=
      "<button\x20type=\x22button\x22\x20data-star=\x22" +
      _0x58f150 +
      _0x216ff0(0x3f6) +
      _0x58f150 +
      _0x216ff0(0x331) +
      _0x216ff0(0x443) +
      (_0x58f150 <= _0x11389f ? _0x216ff0(0x23d) : _0x216ff0(0x25a)) +
      _0x216ff0(0x39f);
  }
  return _0x219cef;
}
function setSpaStar(_0x30dd83, _0x244cf6) {
  const _0x463b37 = _0x201e02,
    _0x1ae569 = _0x30dd83[_0x463b37(0x23e)];
  _0x1ae569[_0x463b37(0x3df)]("[data-star]")[_0x463b37(0x2e9)]((_0x2d344a) => {
    const _0x34dadd = _0x463b37;
    _0x2d344a["classList"][_0x34dadd(0x2de)](
      "text-amber-400",
      Number(_0x2d344a[_0x34dadd(0x36f)][_0x34dadd(0x294)]) <= _0x244cf6,
    ),
      _0x2d344a[_0x34dadd(0x33e)][_0x34dadd(0x2de)](
        _0x34dadd(0x25a),
        Number(_0x2d344a[_0x34dadd(0x36f)][_0x34dadd(0x294)]) > _0x244cf6,
      );
  }),
    _0x1ae569["id"] === _0x463b37(0x421)
      ? (reviewSpaState[_0x463b37(0x350)] = _0x244cf6)
      : ((reviewSpaState["ratings"] = reviewSpaState[_0x463b37(0x26f)] || {}),
        (reviewSpaState["ratings"][_0x1ae569["id"]] = _0x244cf6));
}
function uploadReviewPhoto(_0x5aaaa8, _0x104ff1) {
  const _0x2b0d7e = _0x201e02,
    _0x2f3325 = _0x5aaaa8[_0x2b0d7e(0x42a)][_0x2b0d7e(0x289)][0x0];
  if (!_0x2f3325) return;
  if (_0x2f3325[_0x2b0d7e(0x2d3)] > 0x1 * 0x400 * 0x400) {
    showIosModal(_0x2b0d7e(0x433));
    return;
  }
  const _0x1f4387 = new FormData();
  _0x1f4387[_0x2b0d7e(0x49e)]("photos", _0x2f3325),
    fetch(_d(_0x2b0d7e(0x53d)), {
      method: _0x2b0d7e(0x571),
      credentials: _0x2b0d7e(0x49f),
      body: _0x1f4387,
    })
      [_0x2b0d7e(0x233)]((_0x337145) => _0x337145[_0x2b0d7e(0x4d2)]())
      [_0x2b0d7e(0x233)]((_0x4a4d41) => {
        const _0x256794 = _0x2b0d7e;
        _0x4a4d41[_0x256794(0x3af)]
          ? ((reviewSpaState[_0x256794(0x2a2)][_0x104ff1] =
              reviewSpaState["pendingUploads"][_0x104ff1] || []),
            reviewSpaState[_0x256794(0x2a2)][_0x104ff1][_0x256794(0x585)](
              _0x4a4d41[_0x256794(0x46e)],
            ),
            renderReviewSpa())
          : showIosModal(_0x4a4d41[_0x256794(0x35f)] || _0x256794(0x530));
      })
      [_0x2b0d7e(0x21d)](() => showIosModal(_0x2b0d7e(0x530)));
}
function removeReviewPhoto(_0xa2343c, _0xe3944b) {
  const _0xf11663 = _0x201e02;
  reviewSpaState[_0xf11663(0x2a2)][_0xa2343c]["splice"](_0xe3944b, 0x1),
    renderReviewSpa();
}
async function submitReviewSpaItem() {
  const _0x1eaba2 = _0x201e02,
    _0x23f9d5 = reviewSpaState;
  if (_0x23f9d5["submitting"]) return;
  const _0x4caa06 = _0x23f9d5[_0x1eaba2(0x4db)][_0x23f9d5[_0x1eaba2(0x4cc)]],
    _0x5d4bc1 = _0x23f9d5[_0x1eaba2(0x26f)] || {},
    _0x105f95 = _0x5d4bc1[_0x1eaba2(0x203)] || 0x0,
    _0x1317fe = _0x5d4bc1["spa-rating-ukuran"] || 0x0,
    _0x2f7b68 = _0x5d4bc1[_0x1eaba2(0x277)] || 0x0;
  if (!_0x105f95 || !_0x1317fe || !_0x2f7b68) {
    showIosModal(_0x1eaba2(0x177));
    return;
  }
  if (_0x23f9d5[_0x1eaba2(0x4cc)] === 0x0 && !_0x23f9d5[_0x1eaba2(0x350)]) {
    showIosModal(_0x1eaba2(0x311));
    return;
  }
  const _0xbb133e =
      (document["getElementById"]("spa-review-text") || {})[_0x1eaba2(0x21b)] ||
      "",
    _0x4f47b6 = Math[_0x1eaba2(0x3d5)](
      (_0x105f95 + _0x1317fe + _0x2f7b68) / 0x3,
    ),
    _0x375ded = new FormData();
  _0x375ded[_0x1eaba2(0x49e)](_0x1eaba2(0x1c8), _0x23f9d5["orderId"]),
    _0x375ded[_0x1eaba2(0x49e)]("productId", _0x4caa06["productId"]),
    _0x375ded[_0x1eaba2(0x49e)]("rating", _0x4f47b6),
    _0x375ded["append"]("ratingBahan", _0x105f95),
    _0x375ded[_0x1eaba2(0x49e)](_0x1eaba2(0x165), _0x1317fe),
    _0x375ded[_0x1eaba2(0x49e)]("ratingWarna", _0x2f7b68),
    _0x375ded[_0x1eaba2(0x49e)]("reviewText", _0xbb133e);
  if (_0x23f9d5[_0x1eaba2(0x4cc)] === 0x0)
    _0x375ded[_0x1eaba2(0x49e)](_0x1eaba2(0x350), _0x23f9d5["deliveryRating"]);
  (_0x23f9d5["pendingUploads"][_0x4caa06[_0x1eaba2(0x2a3)]] || [])[
    _0x1eaba2(0x2e9)
  ]((_0x262c47) => _0x375ded[_0x1eaba2(0x49e)](_0x1eaba2(0x3bb), _0x262c47)),
    (_0x23f9d5[_0x1eaba2(0x2a6)] = !![]);
  const _0x43edf0 = document[_0x1eaba2(0x33a)]("spa-submit-btn");
  _0x43edf0 &&
    ((_0x43edf0["disabled"] = !![]),
    (_0x43edf0[_0x1eaba2(0x20a)] = "Mengirim..."));
  const _0x3a69e2 =
    window[_0x1eaba2(0x3a1)] ||
    "" ||
    (await getCsrfToken()[_0x1eaba2(0x21d)](() => "")) ||
    "";
  fetch(_d(_0x1eaba2(0x348)), {
    method: _0x1eaba2(0x571),
    headers: { "x-csrf-token": _0x3a69e2 },
    credentials: _0x1eaba2(0x49f),
    body: _0x375ded,
  })
    [_0x1eaba2(0x233)]((_0x4c09b0) => _0x4c09b0[_0x1eaba2(0x4d2)]())
    ["then"]((_0x4ae6b5) => {
      const _0x543854 = _0x1eaba2;
      _0x23f9d5[_0x543854(0x2a6)] = ![];
      if (!_0x4ae6b5[_0x543854(0x3af)]) {
        _0x43edf0 &&
          ((_0x43edf0["disabled"] = ![]),
          (_0x43edf0[_0x543854(0x20a)] = _0x543854(0x1eb)));
        if (
          _0x4ae6b5["message"] &&
          _0x4ae6b5["message"]["includes"](_0x543854(0x344))
        ) {
          showIosModal(_0x543854(0x332));
          return;
        }
        showIosModal(_0x4ae6b5[_0x543854(0x35f)] || _0x543854(0x357));
        return;
      }
      (_0x23f9d5[_0x543854(0x4db)][_0x23f9d5["currentIndex"]][
        _0x543854(0x4fb)
      ] = !![]),
        _0x23f9d5[_0x543854(0x4cc)] <
        _0x23f9d5[_0x543854(0x4db)][_0x543854(0x353)] - 0x1
          ? (_0x23f9d5[_0x543854(0x4cc)]++, renderReviewSpa())
          : (showIosModal(_0x543854(0x2be)), closeReviewSpa(), loadOrders());
    })
    [_0x1eaba2(0x21d)](() => {
      const _0x4e1599 = _0x1eaba2;
      (_0x23f9d5[_0x4e1599(0x2a6)] = ![]),
        _0x43edf0 &&
          ((_0x43edf0[_0x4e1599(0x2cf)] = ![]),
          (_0x43edf0["textContent"] = _0x4e1599(0x1eb))),
        showIosModal(_0x4e1599(0x357));
    });
}
function closeReviewSpa() {
  const _0x1e724f = _0x201e02,
    _0x239894 = document[_0x1e724f(0x33a)](_0x1e724f(0x44c));
  if (_0x239894) _0x239894[_0x1e724f(0x4df)]();
  const _0x4211e3 = reviewSpaState;
  try {
    if (_0x4211e3["prevUrl"])
      history[_0x1e724f(0x3d7)]({}, "", _0x4211e3[_0x1e724f(0x226)]);
    if (_0x4211e3["prevTitle"])
      document[_0x1e724f(0x3b2)] = _0x4211e3[_0x1e724f(0x261)];
  } catch (_0x29f092) {}
}
document[_0x201e02(0x41c)](_0x201e02(0x200), () => {
  const _0x1281b7 = _0x201e02;
  document[_0x1281b7(0x3df)](_0x1281b7(0x254))["forEach"]((_0x369761) => {
    const _0x19f5af = _0x1281b7;
    _0x369761["addEventListener"](_0x19f5af(0x461), () => {
      const _0x45c75f = _0x19f5af;
      document[_0x45c75f(0x3df)](_0x45c75f(0x254))[_0x45c75f(0x2e9)](
        (_0x1d0f3b) => {
          const _0x10b240 = _0x45c75f;
          _0x1d0f3b[_0x10b240(0x33e)][_0x10b240(0x4df)](
            "border-[#DF414F]",
            _0x10b240(0x374),
          ),
            _0x1d0f3b[_0x10b240(0x33e)][_0x10b240(0x490)](
              _0x10b240(0x268),
              _0x10b240(0x285),
            );
        },
      ),
        _0x369761[_0x45c75f(0x33e)]["remove"](
          _0x45c75f(0x268),
          "text-gray-400",
        ),
        _0x369761[_0x45c75f(0x33e)]["add"](
          "border-[#DF414F]",
          _0x45c75f(0x374),
        ),
        (ordersFilter = _0x369761[_0x45c75f(0x36f)][_0x45c75f(0x21a)]),
        renderOrders();
    });
  });
});
function getAddressParts() {
  const _0x7b024d = _0x201e02;
  if (!_currentUser || !_currentUser[_0x7b024d(0x26e)])
    return {
      has: ![],
      detail: "",
      kecamatan: "",
      kota: "",
      provinsi: "",
      kodepos: "",
      lat: "",
      lng: "",
    };
  let _0x2d9a95 = _currentUser["address"] || "",
    _0x390073 = "",
    _0xcb54ab = "";
  if (_0x2d9a95["includes"](_0x7b024d(0x538))) {
    const _0x17cf80 = _0x2d9a95[_0x7b024d(0x1c9)]("\x20@Coordinates:")[0x1],
      [_0x1d7a17, _0x20e7f8] = (_0x17cf80 || "")[_0x7b024d(0x1c9)](",");
    (_0x390073 = _0x1d7a17 || ""),
      (_0xcb54ab = _0x20e7f8 || ""),
      (_0x2d9a95 = _0x2d9a95[_0x7b024d(0x1c9)](_0x7b024d(0x538))[0x0]);
  }
  let _0x4d2e70 = "",
    _0x4df0c1 = "",
    _0x52a27d = "",
    _0x3ab77a = "",
    _0x9fa1c5 = "";
  if (_0x2d9a95[_0x7b024d(0x4d0)](_0x7b024d(0x31d))) {
    const _0xe243c8 = _0x2d9a95[_0x7b024d(0x1c9)](_0x7b024d(0x31d));
    (_0x4d2e70 = _0xe243c8[0x0] || ""),
      (_0x4df0c1 = _0xe243c8[0x1] || ""),
      (_0x52a27d = _0xe243c8[0x2] || ""),
      (_0x3ab77a = _0xe243c8[0x3] || ""),
      (_0x9fa1c5 = _0xe243c8[0x4] || "");
  } else _0x4d2e70 = _0x2d9a95;
  return {
    has: !![],
    detail: _0x4d2e70,
    kecamatan: _0x4df0c1,
    kota: _0x52a27d,
    provinsi: _0x3ab77a,
    kodepos: _0x9fa1c5,
    lat: _0x390073,
    lng: _0xcb54ab,
  };
}
function fillAddressForm() {
  const _0x53ef66 = _0x201e02,
    _0x34c12a = getAddressParts();
  (document[_0x53ef66(0x33a)]("addr-detail")[_0x53ef66(0x21b)] =
    _0x34c12a[_0x53ef66(0x552)]),
    (document["getElementById"](_0x53ef66(0x2b1))[_0x53ef66(0x21b)] =
      _0x34c12a[_0x53ef66(0x4d1)]),
    (document[_0x53ef66(0x33a)]("addr-kota")[_0x53ef66(0x21b)] =
      _0x34c12a["kota"]),
    (document[_0x53ef66(0x33a)](_0x53ef66(0x2c4))[_0x53ef66(0x21b)] =
      _0x34c12a[_0x53ef66(0x2c6)]),
    (document["getElementById"](_0x53ef66(0x198))[_0x53ef66(0x21b)] =
      _0x34c12a["kodepos"]),
    (document[_0x53ef66(0x33a)]("addr-latitude")[_0x53ef66(0x21b)] =
      _0x34c12a[_0x53ef66(0x41a)]),
    (document[_0x53ef66(0x33a)](_0x53ef66(0x3f7))[_0x53ef66(0x21b)] =
      _0x34c12a[_0x53ef66(0x2fa)]);
  const _0x47e18a = parseFloat(_0x34c12a[_0x53ef66(0x41a)]) || -6.4194,
    _0x3794b6 = parseFloat(_0x34c12a[_0x53ef66(0x2fa)]) || 107.4589;
  !addressMap
    ? initAddressMap()
    : setTimeout(() => {
        const _0x3f8e39 = _0x53ef66;
        addressMap["invalidateSize"](),
          addressMap[_0x3f8e39(0x4ff)]([_0x47e18a, _0x3794b6], 0xf),
          addressMarker[_0x3f8e39(0x279)]([_0x47e18a, _0x3794b6]);
      }, 0x64);
}
function renderAddressCard() {
  const _0x5eddba = _0x201e02,
    _0x5943a4 = document["getElementById"](_0x5eddba(0x50e)),
    _0x2f30ea = document[_0x5eddba(0x33a)](_0x5eddba(0x513)),
    _0x316cd6 = document[_0x5eddba(0x33a)](_0x5eddba(0x28d));
  if (!_0x5943a4 || !_0x2f30ea) return;
  const _0x355c28 = document[_0x5eddba(0x33a)](_0x5eddba(0x475)),
    _0x14847a = document[_0x5eddba(0x33a)](_0x5eddba(0x2f8)),
    _0x4a1978 = document["getElementById"](_0x5eddba(0x264));
  _0x5943a4[_0x5eddba(0x33e)]["remove"](_0x5eddba(0x304)),
    _0x2f30ea[_0x5eddba(0x33e)][_0x5eddba(0x490)](_0x5eddba(0x304));
  if (_0x316cd6) _0x316cd6[_0x5eddba(0x33e)][_0x5eddba(0x4df)]("hidden");
  if (_0x355c28)
    _0x355c28[_0x5eddba(0x33e)][_0x5eddba(0x4df)](_0x5eddba(0x304));
  if (_0x14847a) _0x14847a["classList"][_0x5eddba(0x4df)](_0x5eddba(0x304));
  if (_0x4a1978) _0x4a1978[_0x5eddba(0x33e)][_0x5eddba(0x490)]("hidden");
  const _0x3ac6b1 = getAddressParts(),
    _0x12822b = document[_0x5eddba(0x33a)](_0x5eddba(0x24b)),
    _0xe1a3af = document["getElementById"](_0x5eddba(0x1ce));
  if (_0x3ac6b1[_0x5eddba(0x2bb)]) {
    if (_0x12822b)
      _0x12822b[_0x5eddba(0x33e)][_0x5eddba(0x4df)](_0x5eddba(0x304));
    if (_0xe1a3af) _0xe1a3af["classList"][_0x5eddba(0x490)](_0x5eddba(0x304));
    const _0x526c08 = document[_0x5eddba(0x33a)](_0x5eddba(0x340)),
      _0x5ddda6 = document["getElementById"](_0x5eddba(0x1e0)),
      _0x4d3dec = document[_0x5eddba(0x33a)](_0x5eddba(0x2f1));
    if (_0x526c08)
      _0x526c08[_0x5eddba(0x20a)] =
        (_currentUser &&
          (_currentUser["name"] || _currentUser[_0x5eddba(0x568)])) ||
        _0x5eddba(0x422);
    if (_0x5ddda6)
      _0x5ddda6[_0x5eddba(0x20a)] =
        (_currentUser && _currentUser["phone"]) || "-";
    if (_0x4d3dec) {
      const _0x10ac84 = [
        _0x3ac6b1["detail"],
        _0x3ac6b1[_0x5eddba(0x4d1)],
        _0x3ac6b1["kota"],
        _0x3ac6b1[_0x5eddba(0x2c6)],
        _0x3ac6b1[_0x5eddba(0x40d)],
      ]
        ["filter"](Boolean)
        [_0x5eddba(0x24e)](",\x20");
      _0x4d3dec[_0x5eddba(0x20a)] = _0x10ac84;
    }
    const _0xe16c12 = getAddressLabel(),
      _0x24f6b1 = document[_0x5eddba(0x33a)]("addr-card-badge"),
      _0x48a5af = document[_0x5eddba(0x33a)](_0x5eddba(0x4d9));
    if (getAddressPrimary()) {
      _0x24f6b1 &&
        (_0x24f6b1[_0x5eddba(0x33e)][_0x5eddba(0x4df)](_0x5eddba(0x304)),
        (_0x24f6b1[_0x5eddba(0x20a)] = _0x5eddba(0x3ae)));
      if (_0x48a5af)
        _0x48a5af[_0x5eddba(0x33e)][_0x5eddba(0x490)](_0x5eddba(0x304));
    } else {
      if (_0x24f6b1) _0x24f6b1["classList"]["add"](_0x5eddba(0x304));
      _0x48a5af &&
        ((_0x48a5af[_0x5eddba(0x20a)] = _0xe16c12),
        _0x48a5af[_0x5eddba(0x33e)]["remove"]("hidden"));
    }
  } else {
    if (_0x12822b)
      _0x12822b[_0x5eddba(0x33e)][_0x5eddba(0x490)](_0x5eddba(0x304));
    if (_0xe1a3af)
      _0xe1a3af[_0x5eddba(0x33e)][_0x5eddba(0x4df)](_0x5eddba(0x304));
  }
}
function showAddressForm() {
  const _0x538dfa = _0x201e02,
    _0x4f041 = document[_0x538dfa(0x33a)](_0x538dfa(0x50e)),
    _0x595c15 = document[_0x538dfa(0x33a)](_0x538dfa(0x513)),
    _0x53a62a = document[_0x538dfa(0x33a)](_0x538dfa(0x28d)),
    _0x352da0 = document["getElementById"](_0x538dfa(0x475)),
    _0x5384db = document["getElementById"](_0x538dfa(0x2f8)),
    _0x2a498c = document[_0x538dfa(0x33a)](_0x538dfa(0x264));
  if (_0x4f041) _0x4f041[_0x538dfa(0x33e)][_0x538dfa(0x490)](_0x538dfa(0x304));
  if (_0x595c15) _0x595c15["classList"][_0x538dfa(0x4df)]("hidden");
  if (_0x53a62a) _0x53a62a[_0x538dfa(0x33e)][_0x538dfa(0x490)]("hidden");
  if (_0x352da0)
    _0x352da0[_0x538dfa(0x33e)][_0x538dfa(0x490)](_0x538dfa(0x304));
  if (_0x5384db) _0x5384db[_0x538dfa(0x33e)]["add"](_0x538dfa(0x304));
  if (_0x2a498c)
    _0x2a498c[_0x538dfa(0x33e)][_0x538dfa(0x4df)](_0x538dfa(0x304));
  fillAddressForm();
  const _0x309325 = getAddressPrimary(),
    _0x3413bc = document[_0x538dfa(0x33a)]("addr-primary-toggle");
  if (_0x3413bc) setToggleState(_0x3413bc, _0x309325);
  const _0x39056b = getAddressLabel();
  selectAddrLabel(_0x39056b === "kantor" ? "kantor" : _0x538dfa(0x3d9), ![]);
}
function showAddressCard() {
  renderAddressCard();
}
function getAddressPrimary() {
  const _0x20d635 = _0x201e02;
  try {
    const _0x110fd0 = localStorage[_0x20d635(0x57a)](_0x20d635(0x489));
    return _0x110fd0 === null ? !![] : _0x110fd0 === _0x20d635(0x33b);
  } catch (_0x124e82) {
    return !![];
  }
}
function getAddressLabel() {
  const _0x2b35b0 = _0x201e02;
  try {
    return localStorage["getItem"](_0x2b35b0(0x430)) || _0x2b35b0(0x3d9);
  } catch (_0x45d814) {
    return "rumah";
  }
}
function toggleAddressPrimary(_0x1aabf6) {
  const _0x50f5da = _0x201e02,
    _0x41e935 = getToggleState(_0x1aabf6);
  setToggleState(_0x1aabf6, !_0x41e935);
  try {
    localStorage["setItem"](_0x50f5da(0x489), String(!_0x41e935));
  } catch (_0x35aa4d) {}
}
function selectAddrLabel(_0x492677, _0x1b01a4) {
  const _0x23e2b7 = _0x201e02,
    _0x3abf79 = document[_0x23e2b7(0x33a)](_0x23e2b7(0x271)),
    _0x91eba4 = document[_0x23e2b7(0x33a)](_0x23e2b7(0x56b));
  if (_0x3abf79) {
    const _0x5aae0d = _0x492677 === "rumah";
    _0x3abf79[_0x23e2b7(0x2e3)][_0x23e2b7(0x463)] = _0x5aae0d
      ? _0x23e2b7(0x266)
      : _0x23e2b7(0x533);
    const _0x2176d5 = _0x3abf79[_0x23e2b7(0x4b8)](_0x23e2b7(0x2ab));
    if (_0x2176d5)
      _0x2176d5["src"] =
        _0x23e2b7(0x32c) + (_0x5aae0d ? _0x23e2b7(0x4b9) : _0x23e2b7(0x37e));
  }
  if (_0x91eba4) {
    const _0x109e30 = _0x492677 === _0x23e2b7(0x270);
    _0x91eba4[_0x23e2b7(0x2e3)][_0x23e2b7(0x463)] = _0x109e30
      ? _0x23e2b7(0x266)
      : "#D1D5DB";
    const _0x166316 = _0x91eba4["querySelector"](_0x23e2b7(0x2ab));
    if (_0x166316)
      _0x166316[_0x23e2b7(0x27e)] =
        _0x23e2b7(0x3b5) + (_0x109e30 ? "DF414F" : _0x23e2b7(0x37e));
  }
  if (_0x1b01a4 !== ![])
    try {
      localStorage[_0x23e2b7(0x1dc)](_0x23e2b7(0x430), _0x492677);
    } catch (_0x3ed98f) {}
}
async function updateUserAddress(_0x2b297e) {
  const _0x111b1c = _0x201e02;
  if (_0x2b297e) _0x2b297e["preventDefault"]();
  const _0x5782de = document["getElementById"](_0x111b1c(0x2eb)),
    _0x4b787e = document[_0x111b1c(0x33a)](_0x111b1c(0x1dd)),
    _0x192993 = document["getElementById"](_0x111b1c(0x512)),
    _0x172ebd = document[_0x111b1c(0x33a)](_0x111b1c(0x2b1)),
    _0x289d43 = document[_0x111b1c(0x33a)]("addr-kota"),
    _0xc5196c = document["getElementById"](_0x111b1c(0x2c4)),
    _0x288a02 = document[_0x111b1c(0x33a)](_0x111b1c(0x198)),
    _0x5e7d9c = document[_0x111b1c(0x33a)](_0x111b1c(0x51c)),
    _0x140dbc = document[_0x111b1c(0x33a)](_0x111b1c(0x3f7));
  if (!_0x4b787e || !_0x172ebd || !_0x289d43 || !_0xc5196c || !_0x288a02)
    return;
  const _0x5ce283 = _0x4b787e["value"][_0x111b1c(0x53f)](),
    _0xd5bdaa = _0x172ebd[_0x111b1c(0x21b)][_0x111b1c(0x53f)](),
    _0x4b9610 = _0x289d43[_0x111b1c(0x21b)][_0x111b1c(0x53f)](),
    _0x1ddb62 = _0xc5196c[_0x111b1c(0x21b)][_0x111b1c(0x53f)](),
    _0x368042 = _0x288a02[_0x111b1c(0x21b)][_0x111b1c(0x53f)](),
    _0x9e3cad = _0x5e7d9c ? _0x5e7d9c[_0x111b1c(0x21b)] : _0x111b1c(0x341),
    _0x3e93d7 = _0x140dbc ? _0x140dbc[_0x111b1c(0x21b)] : "107.4589";
  _0x192993["classList"]["add"](_0x111b1c(0x304)),
    _0x4b787e[_0x111b1c(0x33e)]["remove"](_0x111b1c(0x164));
  const _0x3f8904 = /\d/[_0x111b1c(0x2ed)](_0x5ce283);
  if (_0x5ce283["length"] < 0xa || !_0x3f8904) {
    (_0x192993["textContent"] = _0x111b1c(0x2e0)),
      _0x192993[_0x111b1c(0x33e)][_0x111b1c(0x4df)](_0x111b1c(0x304)),
      _0x4b787e[_0x111b1c(0x33e)][_0x111b1c(0x490)](_0x111b1c(0x164)),
      _0x4b787e[_0x111b1c(0x1f3)]();
    return;
  }
  const _0x3178af =
    _0x5ce283 +
    _0x111b1c(0x31d) +
    _0xd5bdaa +
    _0x111b1c(0x31d) +
    _0x4b9610 +
    _0x111b1c(0x31d) +
    _0x1ddb62 +
    _0x111b1c(0x31d) +
    _0x368042 +
    _0x111b1c(0x538) +
    _0x9e3cad +
    "," +
    _0x3e93d7;
  if (!_currentUser || !_currentUser["id"]) return;
  const _0x72c264 = _currentUser["id"];
  _0x5782de &&
    ((_0x5782de[_0x111b1c(0x20a)] = _0x111b1c(0x1c2)),
    (_0x5782de[_0x111b1c(0x2cf)] = !![]));
  try {
    const _0x2dccb6 = await fetch(_d(_0x111b1c(0x402)), {
        method: "POST",
        headers: { "Content-Type": _0x111b1c(0x518) },
        body: JSON[_0x111b1c(0x232)]({ userId: _0x72c264, address: _0x3178af }),
      }),
      _0x44fded = await _0x2dccb6["json"]();
    _0x44fded["success"]
      ? ((_currentUser[_0x111b1c(0x26e)] = _0x3178af),
        (document[_0x111b1c(0x33a)]("addr-detail")[_0x111b1c(0x21b)] =
          _0x5ce283),
        (document["getElementById"](_0x111b1c(0x2b1))[_0x111b1c(0x21b)] =
          _0xd5bdaa),
        (document["getElementById"](_0x111b1c(0x26c))[_0x111b1c(0x21b)] =
          _0x4b9610),
        (document["getElementById"](_0x111b1c(0x2c4))[_0x111b1c(0x21b)] =
          _0x1ddb62),
        (document[_0x111b1c(0x33a)]("addr-kodepos")["value"] = _0x368042),
        _0x5782de &&
          ((_0x5782de[_0x111b1c(0x20a)] = _0x111b1c(0x2b0)),
          _0x5782de["classList"][_0x111b1c(0x477)](
            _0x111b1c(0x1a6),
            "bg-emerald-600",
          )),
        setTimeout(() => {
          const _0x49eff1 = _0x111b1c;
          _0x5782de &&
            ((_0x5782de[_0x49eff1(0x20a)] = "SAVE\x20ADDRESS"),
            _0x5782de["classList"]["replace"](
              "bg-emerald-600",
              _0x49eff1(0x1a6),
            ),
            (_0x5782de[_0x49eff1(0x2cf)] = ![])),
            renderAddressCard();
        }, 0x320))
      : _0x5782de &&
        ((_0x5782de[_0x111b1c(0x20a)] = "SAVE\x20ADDRESS"),
        (_0x5782de["disabled"] = ![]));
  } catch (_0x42fbe4) {
    _0x5782de &&
      ((_0x5782de[_0x111b1c(0x20a)] = _0x111b1c(0x205)),
      (_0x5782de[_0x111b1c(0x2cf)] = ![]));
  }
}
window[_0x201e02(0x41c)](_0x201e02(0x200), () => {
  const _0x2d3244 = _0x201e02;
  if (!_currentUser) return;
  if (_currentUser[_0x2d3244(0x26e)]) {
    let _0x14efc1 = _currentUser[_0x2d3244(0x26e)][_0x2d3244(0x1c9)](
      _0x2d3244(0x538),
    )[0x0];
    if (_0x14efc1[_0x2d3244(0x4d0)]("|")) {
      const _0x6eb519 = _0x14efc1[_0x2d3244(0x1c9)]("\x20|\x20"),
        _0x5b619e = [
          _0x2d3244(0x1dd),
          _0x2d3244(0x2b1),
          _0x2d3244(0x26c),
          "addr-provinsi",
          _0x2d3244(0x198),
        ],
        _0x7e4d21 = [
          _0x6eb519[0x0],
          _0x6eb519[0x1],
          _0x6eb519[0x2],
          _0x6eb519[0x3],
          _0x6eb519[0x4],
        ];
      _0x5b619e[_0x2d3244(0x2e9)]((_0x4809e5, _0x23af92) => {
        const _0x2f001b = _0x2d3244,
          _0x4e42d7 = document[_0x2f001b(0x33a)](_0x4809e5);
        if (_0x4e42d7) _0x4e42d7[_0x2f001b(0x21b)] = _0x7e4d21[_0x23af92] || "";
      });
    }
  }
});
function generateRandomPassword(_0x1067ed = 0xe) {
  const _0x32d75c = _0x201e02,
    _0x1e52f8 = _0x32d75c(0x392),
    _0x16efcc = _0x32d75c(0x296),
    _0x37182a = _0x32d75c(0x4f1),
    _0x3e5039 = _0x32d75c(0x54e),
    _0x29cf78 = _0x1e52f8 + _0x16efcc + _0x37182a + _0x3e5039,
    _0xf3c542 = (_0x1aebca) =>
      _0x1aebca[
        Math["floor"](Math[_0x32d75c(0x39a)]() * _0x1aebca[_0x32d75c(0x353)])
      ],
    _0x5813c6 = [
      _0xf3c542(_0x1e52f8),
      _0xf3c542(_0x16efcc),
      _0xf3c542(_0x37182a),
      _0xf3c542(_0x3e5039),
    ];
  for (
    let _0x24c18f = _0x5813c6[_0x32d75c(0x353)];
    _0x24c18f < _0x1067ed;
    _0x24c18f++
  ) {
    _0x5813c6[_0x32d75c(0x585)](_0xf3c542(_0x29cf78));
  }
  for (
    let _0x4161a6 = _0x5813c6["length"] - 0x1;
    _0x4161a6 > 0x0;
    _0x4161a6--
  ) {
    const _0x340c1e = Math["floor"](
      Math[_0x32d75c(0x39a)]() * (_0x4161a6 + 0x1),
    );
    [_0x5813c6[_0x4161a6], _0x5813c6[_0x340c1e]] = [
      _0x5813c6[_0x340c1e],
      _0x5813c6[_0x4161a6],
    ];
  }
  return _0x5813c6["join"]("");
}
function refreshSuggestedPassword() {
  const _0x358de6 = _0x201e02,
    _0x389442 = generateRandomPassword(),
    _0x2a65f1 = document[_0x358de6(0x33a)](_0x358de6(0x1b5)),
    _0x12a300 = document[_0x358de6(0x33a)]("confirm-password");
  if (_0x2a65f1) _0x2a65f1[_0x358de6(0x21b)] = _0x389442;
  if (_0x12a300) _0x12a300[_0x358de6(0x21b)] = _0x389442;
  validateOtpButton();
}
const otpBtn = document[_0x201e02(0x33a)](_0x201e02(0x511));
let otpCooldown = ![];
function validateOtpButton() {
  const _0x1ca7bf = _0x201e02,
    _0x64179 = document[_0x1ca7bf(0x33a)](_0x1ca7bf(0x38c))[_0x1ca7bf(0x21b)][
      _0x1ca7bf(0x53f)
    ](),
    _0x387c0e = document[_0x1ca7bf(0x33a)](_0x1ca7bf(0x1b5))[_0x1ca7bf(0x21b)][
      _0x1ca7bf(0x53f)
    ](),
    _0xf4d5c2 = document[_0x1ca7bf(0x33a)](_0x1ca7bf(0x31e))["value"][
      _0x1ca7bf(0x53f)
    ]();
  !_0x64179 || !_0x387c0e || !_0xf4d5c2
    ? ((otpBtn[_0x1ca7bf(0x2cf)] = !![]),
      otpBtn[_0x1ca7bf(0x33e)]["add"](_0x1ca7bf(0x18f), "cursor-not-allowed"))
    : ((otpBtn[_0x1ca7bf(0x2cf)] = ![]),
      otpBtn["classList"]["remove"](_0x1ca7bf(0x18f), _0x1ca7bf(0x516)));
}
document[_0x201e02(0x33a)](_0x201e02(0x38c))[_0x201e02(0x41c)](
  _0x201e02(0x424),
  validateOtpButton,
),
  document[_0x201e02(0x33a)](_0x201e02(0x1b5))[_0x201e02(0x41c)](
    _0x201e02(0x424),
    validateOtpButton,
  ),
  document["getElementById"](_0x201e02(0x31e))[_0x201e02(0x41c)](
    _0x201e02(0x424),
    validateOtpButton,
  ),
  validateOtpButton(),
  document[_0x201e02(0x33a)](_0x201e02(0x283))[_0x201e02(0x41c)](
    _0x201e02(0x25e),
    async (_0x478f61) => {
      const _0x3d0531 = _0x201e02;
      _0x478f61["preventDefault"]();
      const _0x29b475 = document["getElementById"](_0x3d0531(0x181)),
        _0x2e233f =
          document[_0x3d0531(0x33a)]("current-password")[_0x3d0531(0x21b)][
            _0x3d0531(0x53f)
          ](),
        _0x4e1f40 = document[_0x3d0531(0x33a)](_0x3d0531(0x1b5))[
          _0x3d0531(0x21b)
        ]["trim"](),
        _0x279479 = document[_0x3d0531(0x33a)](_0x3d0531(0x31e))["value"][
          _0x3d0531(0x53f)
        ](),
        _0x5d91e7 = document[_0x3d0531(0x33a)]("otp-code")["value"]["trim"]();
      if (!_0x2e233f || !_0x4e1f40 || !_0x279479 || !_0x5d91e7) {
        showIosModal("Lengkapi\x20semua\x20form\x20terlebih\x20dahulu.");
        return;
      }
      if (_0x4e1f40 !== _0x279479) {
        showIosModal(_0x3d0531(0x435));
        return;
      }
      const _0x5a968b = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,16}$/;
      if (!_0x5a968b[_0x3d0531(0x2ed)](_0x4e1f40)) {
        showIosModal(
          "Password\x20harus\x208-16\x20karakter\x20dan\x20mengandung\x20huruf\x20besar,\x20huruf\x20kecil,\x20angka,\x20dan\x20simbol.",
        );
        return;
      }
      (_0x29b475["disabled"] = !![]),
        (_0x29b475[_0x3d0531(0x235)] = _0x3d0531(0x399));
      try {
        const _0x4eb743 = await fetch(_d(_0x3d0531(0x45c)), {
            method: "POST",
            credentials: _0x3d0531(0x49f),
            headers: { "Content-Type": _0x3d0531(0x518) },
            body: JSON[_0x3d0531(0x232)]({
              current: _0x2e233f,
              newPass: _0x4e1f40,
              otp: _0x5d91e7,
            }),
          }),
          _0x103efd = await _0x4eb743[_0x3d0531(0x4d2)]();
        _0x4eb743["ok"] && _0x103efd[_0x3d0531(0x3af)]
          ? (showIosModal(_0x3d0531(0x413)),
            document[_0x3d0531(0x33a)]("password-form")["reset"]())
          : showIosModal(_0x103efd[_0x3d0531(0x35f)] || _0x3d0531(0x208));
      } catch (_0x493c60) {
        console["error"](_0x493c60), showIosModal(_0x3d0531(0x320));
      } finally {
        (_0x29b475[_0x3d0531(0x2cf)] = ![]),
          (_0x29b475[_0x3d0531(0x235)] = "SAVE\x20PASSWORD");
      }
    },
  ),
  otpBtn["addEventListener"]("click", async () => {
    const _0x4b382c = _0x201e02;
    if (otpCooldown) return;
    const _0x13087e = document[_0x4b382c(0x33a)](_0x4b382c(0x38c))[
        _0x4b382c(0x21b)
      ][_0x4b382c(0x53f)](),
      _0x2bfc95 = document[_0x4b382c(0x33a)](_0x4b382c(0x1b5))["value"][
        "trim"
      ](),
      _0x17291a = document[_0x4b382c(0x33a)](_0x4b382c(0x31e))["value"][
        _0x4b382c(0x53f)
      ]();
    if (!_0x13087e || !_0x2bfc95 || !_0x17291a) {
      showIosModal(_0x4b382c(0x2fb));
      return;
    }
    if (_0x2bfc95 !== _0x17291a) {
      showIosModal(_0x4b382c(0x44a));
      return;
    }
    const _0xe0d21 = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,16}$/;
    if (!_0xe0d21[_0x4b382c(0x2ed)](_0x2bfc95)) {
      showIosModal(_0x4b382c(0x397));
      return;
    }
    (otpBtn[_0x4b382c(0x2cf)] = !![]),
      (otpBtn["innerHTML"] =
        "\x0a\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex\x20items-center\x20gap-1\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22w-3\x20h-3\x20border-2\x20border-gray-400/40\x20border-t-gray-700\x20rounded-full\x20animate-spin\x22></div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span>SENDING...</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20");
    try {
      const _0x2dc96a = await fetch(_d(_0x4b382c(0x26a)), {
          method: _0x4b382c(0x571),
          credentials: "include",
          headers: { "Content-Type": _0x4b382c(0x518) },
        }),
        _0x54f0b0 = await _0x2dc96a["json"]();
      if (_0x54f0b0[_0x4b382c(0x3af)]) {
        showIosModal(_0x4b382c(0x2c9));
        let _0x364292 = 0x3c;
        (otpCooldown = !![]), (otpBtn["disabled"] = !![]);
        const _0x1aac8b = setInterval(() => {
          const _0x4ec702 = _0x4b382c;
          (otpBtn[_0x4ec702(0x3f0)] = _0x364292 + "s"),
            _0x364292--,
            _0x364292 < 0x0 &&
              (clearInterval(_0x1aac8b),
              (otpCooldown = ![]),
              (otpBtn[_0x4ec702(0x2cf)] = ![]),
              (otpBtn[_0x4ec702(0x3f0)] = "SEND\x20OTP"));
        }, 0x3e8);
      } else
        showIosModal(_0x54f0b0[_0x4b382c(0x35f)] || _0x4b382c(0x38e)),
          (otpBtn[_0x4b382c(0x2cf)] = ![]),
          (otpBtn["innerText"] = "SEND\x20OTP");
    } catch (_0x4ba85f) {
      console[_0x4b382c(0x241)](_0x4b382c(0x3c5), _0x4ba85f),
        showIosModal("Server\x20is\x20offline\x20or\x20unreachable."),
        (otpBtn["disabled"] = ![]),
        (otpBtn["innerText"] = _0x4b382c(0x184));
    }
  });
let showingAllNotif = ![],
  notifCache = [];
async function loadNotifications() {
  const _0x277875 = _0x201e02;
  showingAllNotif = ![];
  const _0x5a2569 = document["getElementById"](_0x277875(0x521));
  _0x5a2569[_0x277875(0x235)] =
    "<div\x20class=\x22py-12\x20px-5\x20text-center\x20text-gray-400\x20text-xs\x22>Loading...</div>";
  try {
    const _0x274b86 = await fetch(_d(_0x277875(0x4ab)), {
        credentials: "include",
      }),
      _0x44d342 = await _0x274b86[_0x277875(0x4d2)]();
    notifCache = _0x44d342 || [];
    notifCache[_0x277875(0x353)] > 0x0 &&
      localStorage[_0x277875(0x1dc)](_0x277875(0x187), notifCache[0x0]["id"]);
    if (!notifCache || notifCache[_0x277875(0x353)] === 0x0) {
      _0x5a2569["innerHTML"] = _0x277875(0x1e1);
      const _0x5d4fab = document["getElementById"](_0x277875(0x299));
      if (_0x5d4fab)
        _0x5d4fab[_0x277875(0x33e)][_0x277875(0x490)](_0x277875(0x304));
      return;
    }
    const _0x1c0a22 = showingAllNotif
      ? notifCache
      : notifCache[_0x277875(0x194)](0x0, 0x5);
    _0x5a2569["innerHTML"] = _0x1c0a22[_0x277875(0x2e8)](
      (_0x5b4f02) =>
        _0x277875(0x448) +
        escapeHtml(_0x5b4f02["title"]) +
        _0x277875(0x292) +
        formatDate(_0x5b4f02[_0x277875(0x1bd)]) +
        _0x277875(0x56d) +
        escapeHtml(_0x5b4f02["message"]) +
        "</p>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20",
    )[_0x277875(0x24e)]("");
    const _0x2cf2f5 = document[_0x277875(0x33a)](_0x277875(0x299));
    _0x2cf2f5 &&
      (_0x2cf2f5[_0x277875(0x33e)][_0x277875(0x4df)](_0x277875(0x304)),
      _0x2cf2f5[_0x277875(0x33e)][_0x277875(0x2de)](
        _0x277875(0x304),
        notifCache[_0x277875(0x353)] <= 0x5,
      ),
      (_0x2cf2f5[_0x277875(0x20a)] = showingAllNotif
        ? _0x277875(0x48f)
        : _0x277875(0x3bc)),
      (_0x2cf2f5["onclick"] = showingAllNotif
        ? resetNotifView
        : loadAllNotifications));
  } catch (_0x5bc2c3) {
    _0x5a2569[_0x277875(0x235)] = _0x277875(0x4ec);
  }
}
function loadAllNotifications() {
  (showingAllNotif = !![]), renderNotifFromCache();
}
function resetNotifView() {
  (showingAllNotif = ![]), renderNotifFromCache();
}
function renderNotifFromCache() {
  const _0x1c9988 = _0x201e02,
    _0x411a3e = document[_0x1c9988(0x33a)](_0x1c9988(0x521));
  if (!notifCache || notifCache[_0x1c9988(0x353)] === 0x0) {
    _0x411a3e["innerHTML"] = _0x1c9988(0x51b);
    return;
  }
  const _0x706e = showingAllNotif
    ? notifCache
    : notifCache[_0x1c9988(0x194)](0x0, 0x5);
  _0x411a3e[_0x1c9988(0x235)] = _0x706e["map"](
    (_0x49bfca) =>
      "\x0a\x20\x20\x20\x20<div\x20class=\x22flex\x20gap-2.5\x20py-3\x20border-b\x20border-gray-50\x20hover:bg-orange-50/30\x20transition-colors\x20cursor-pointer\x22\x20onclick=\x22toggleText(this)\x22>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22shrink-0\x20mt-0.5\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22w-7\x20h-7\x20rounded-full\x20bg-[#df414e25]\x20flex\x20items-center\x20justify-center\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<img\x20src=\x22https://img.icons8.com/?size=100&id=11668&format=png&color=DF414F\x22\x20class=\x22w-4\x20h-4\x22\x20alt=\x22notif-icon\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex-1\x20min-w-0\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex\x20justify-between\x20items-start\x20mb-0.5\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<h4\x20class=\x22text-[12px]\x20font-bold\x20text-gray-800\x20truncate\x22>" +
      escapeHtml(_0x49bfca[_0x1c9988(0x3b2)]) +
      _0x1c9988(0x579) +
      formatDate(_0x49bfca["created_at"]) +
      _0x1c9988(0x22e) +
      escapeHtml(_0x49bfca[_0x1c9988(0x35f)]) +
      _0x1c9988(0x551),
  )[_0x1c9988(0x24e)]("");
  const _0x89be3c = document[_0x1c9988(0x33a)]("lihat-semua-notif-btn");
  _0x89be3c &&
    (_0x89be3c[_0x1c9988(0x33e)]["remove"](_0x1c9988(0x304)),
    _0x89be3c[_0x1c9988(0x33e)][_0x1c9988(0x2de)](
      "hidden",
      notifCache[_0x1c9988(0x353)] <= 0x5,
    ),
    (_0x89be3c[_0x1c9988(0x20a)] = showingAllNotif
      ? _0x1c9988(0x48f)
      : "Lihat\x20Semua"),
    (_0x89be3c[_0x1c9988(0x411)] = showingAllNotif
      ? resetNotifView
      : loadAllNotifications));
}
function formatDate(_0x79b838) {
  const _0x25e995 = _0x201e02,
    _0x244f1c = new Date(_0x79b838);
  return _0x244f1c[_0x25e995(0x580)]("id-ID", {
    day: _0x25e995(0x4e3),
    month: _0x25e995(0x358),
    hour: _0x25e995(0x16e),
    minute: _0x25e995(0x16e),
  });
}
function formatDateOnly(_0x544977) {
  const _0x2900ed = _0x201e02;
  if (!_0x544977) return "-";
  const _0x2773db = new Date(_0x544977);
  return _0x2773db[_0x2900ed(0x580)]("id-ID", {
    day: _0x2900ed(0x4e3),
    month: "short",
    year: _0x2900ed(0x4e3),
  });
}
function toggleText(_0x5a19fc) {
  const _0x5d469f = _0x201e02,
    _0x52a471 = _0x5a19fc["querySelector"](_0x5d469f(0x1b0)),
    _0x558d41 = _0x5a19fc[_0x5d469f(0x4b8)](_0x5d469f(0x4f3));
  _0x52a471[_0x5d469f(0x33e)][_0x5d469f(0x2de)]("line-clamp-2"),
    _0x52a471[_0x5d469f(0x33e)]["toggle"](_0x5d469f(0x176)),
    (_0x52a471[_0x5d469f(0x2e3)][_0x5d469f(0x3fb)] = _0x5d469f(0x1db)),
    (_0x558d41[_0x5d469f(0x2e3)][_0x5d469f(0x3f4)] = _0x52a471[
      _0x5d469f(0x33e)
    ]["contains"](_0x5d469f(0x176))
      ? _0x5d469f(0x2e5)
      : _0x5d469f(0x523)),
    event["stopPropagation"]();
}
function switchTab(_0x25106a, _0x304dc5) {
  const _0x2fb6e9 = _0x201e02;
  document[_0x2fb6e9(0x3df)](".menu-item")["forEach"]((_0x55093d) => {
    const _0x228119 = _0x2fb6e9;
    _0x55093d["classList"][_0x228119(0x4df)](_0x228119(0x444)),
      _0x55093d[_0x228119(0x4b8)]("span")[_0x228119(0x33e)][_0x228119(0x477)](
        _0x228119(0x388),
        "text-gray-500",
      ),
      _0x55093d[_0x228119(0x4b8)](_0x228119(0x255))[_0x228119(0x33e)][
        _0x228119(0x4df)
      ](_0x228119(0x28c));
  }),
    _0x25106a[_0x2fb6e9(0x33e)][_0x2fb6e9(0x490)](_0x2fb6e9(0x444)),
    _0x25106a[_0x2fb6e9(0x4b8)](_0x2fb6e9(0x255))[_0x2fb6e9(0x33e)]["replace"](
      "text-gray-500",
      "text-black",
    ),
    _0x25106a["querySelector"]("span")[_0x2fb6e9(0x33e)][_0x2fb6e9(0x490)](
      _0x2fb6e9(0x28c),
    ),
    _0x25106a[_0x2fb6e9(0x4b8)]("img")[_0x2fb6e9(0x33e)]["add"]("brightness-0");
}
function toggleNotifSettings(_0x142fc2) {
  const _0x12535c = _0x201e02,
    _0x8880f6 = getToggleState(_0x142fc2);
  setToggleState(_0x142fc2, !_0x8880f6),
    localStorage["setItem"](
      _0x12535c(0x4c4),
      !_0x8880f6 ? "true" : _0x12535c(0x20d),
    );
}
function toggleLoginNotif(_0x3f4504) {
  const _0x537d2a = _0x201e02,
    _0x18e3a2 = getToggleState(_0x3f4504);
  setToggleState(_0x3f4504, !_0x18e3a2),
    localStorage[_0x537d2a(0x1dc)](
      _0x537d2a(0x3cb),
      !_0x18e3a2 ? "true" : _0x537d2a(0x20d),
    );
}
function toggleEmailNotif(_0x171d88) {
  const _0x2fe6a8 = _0x201e02,
    _0x5d1285 = getToggleState(_0x171d88);
  setToggleState(_0x171d88, !_0x5d1285),
    localStorage[_0x2fe6a8(0x1dc)](
      _0x2fe6a8(0x488),
      !_0x5d1285 ? _0x2fe6a8(0x33b) : "false",
    );
}
function toggleDarkMode(_0xb99b77) {
  const _0x1c32f0 = _0x201e02,
    _0x43c66c = getToggleState(_0xb99b77);
  setToggleState(_0xb99b77, !_0x43c66c),
    localStorage["setItem"](
      "dark_mode_enabled",
      !_0x43c66c ? _0x1c32f0(0x33b) : _0x1c32f0(0x20d),
    ),
    document[_0x1c32f0(0x398)]["classList"][_0x1c32f0(0x2de)](
      _0x1c32f0(0x428),
      !_0x43c66c,
    ),
    applyDarkModeToFixed(!_0x43c66c);
}
function applyDarkModeToFixed(_0x1dfe1a) {
  const _0x536702 = _0x201e02;
  document["querySelectorAll"](".fixed,\x20.sticky")[_0x536702(0x2e9)](
    (_0xfde3f9) => {
      const _0x385798 = _0x536702;
      if (_0x1dfe1a) {
        (_0xfde3f9["dataset"][_0x385798(0x53b)] =
          _0xfde3f9["style"][_0x385798(0x484)]),
          (_0xfde3f9[_0x385798(0x2e3)][_0x385798(0x484)] = _0x385798(0x30a));
        const _0x5da684 = _0xfde3f9["querySelector"]("[class*=\x22text-\x22]");
        if (_0x5da684)
          _0x5da684[_0x385798(0x2e3)][_0x385798(0x3fb)] = _0x385798(0x457);
      } else {
        if (_0xfde3f9[_0x385798(0x36f)][_0x385798(0x53b)])
          _0xfde3f9["style"][_0x385798(0x484)] =
            _0xfde3f9["dataset"][_0x385798(0x53b)];
        else _0xfde3f9["style"][_0x385798(0x484)] = "";
      }
    },
  );
}
window[_0x201e02(0x4c3)] = applyDarkModeToFixed;
function clearLocalCache() {
  const _0x106c36 = _0x201e02;
  if (confirm(_0x106c36(0x43c))) {
    const _0xb92550 = [
        "token",
        _0x106c36(0x410),
        _0x106c36(0x3ff),
        _0x106c36(0x2dc),
        _0x106c36(0x4c4),
        _0x106c36(0x3cb),
        "email_notif_enabled",
        _0x106c36(0x30d),
      ],
      _0x33c5a2 = {};
    _0xb92550[_0x106c36(0x2e9)]((_0x3c1751) => {
      const _0xdefafb = _0x106c36,
        _0x51059e = localStorage[_0xdefafb(0x57a)](_0x3c1751);
      if (_0x51059e) _0x33c5a2[_0x3c1751] = _0x51059e;
    }),
      localStorage[_0x106c36(0x339)](),
      Object["entries"](_0x33c5a2)["forEach"](([_0x3c8c51, _0x5dcb0f]) =>
        localStorage[_0x106c36(0x1dc)](_0x3c8c51, _0x5dcb0f),
      ),
      showIosModal(_0x106c36(0x2a0));
  }
}
async function checkGlobalNotifications() {
  const _0x26f162 = _0x201e02;
  if (localStorage[_0x26f162(0x57a)](_0x26f162(0x4c4)) === _0x26f162(0x20d))
    return;
  try {
    const _0x475d28 = await fetch(_d(_0x26f162(0x4ab)), {
      credentials: "include",
    });
    if (!_0x475d28["ok"]) return;
    const _0x4bf07e = await _0x475d28[_0x26f162(0x4d2)](),
      _0x51daa5 = _0x4bf07e[_0x26f162(0x21a)](
        (_0x311736) => _0x311736[_0x26f162(0x28e)] === 0x1,
      );
    for (const _0x14a44c of _0x51daa5) {
      const _0x51849a = localStorage[_0x26f162(0x57a)](
        STORAGE_KEYS[_0x26f162(0x22a)](_0x14a44c["id"]),
      );
      if (!_0x51849a) {
        if (typeof showIosModal === _0x26f162(0x4ca)) {
          const _0x8f65d0 =
            (_0x14a44c[_0x26f162(0x3b2)] ? _0x14a44c["title"] + ":\x20" : "") +
            (_0x14a44c["message"] || _0x26f162(0x219));
          showIosModal(_0x8f65d0);
        }
        localStorage[_0x26f162(0x1dc)](
          STORAGE_KEYS[_0x26f162(0x22a)](_0x14a44c["id"]),
          _0x26f162(0x33b),
        );
        break;
      }
    }
  } catch (_0x5c6a59) {
    console[_0x26f162(0x241)](_0x26f162(0x41b), _0x5c6a59);
  }
}
function showTopToast(_0x26fd8d) {
  const _0x430fa9 = _0x201e02,
    _0x48d011 = document[_0x430fa9(0x325)]("div");
  (_0x48d011[_0x430fa9(0x27f)] = _0x430fa9(0x50d)),
    (_0x48d011["innerHTML"] =
      _0x430fa9(0x3c9) +
      _0x26fd8d[_0x430fa9(0x3b2)] +
      "</h4>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<p\x20class=\x22text-[11px]\x20text-gray-500\x20truncate\x22>" +
      _0x26fd8d[_0x430fa9(0x35f)] +
      _0x430fa9(0x4f7)),
    document[_0x430fa9(0x1e5)]["appendChild"](_0x48d011),
    setTimeout(() => {
      const _0x2c9372 = _0x430fa9;
      _0x48d011[_0x2c9372(0x33e)]["remove"](_0x2c9372(0x539), _0x2c9372(0x267)),
        _0x48d011[_0x2c9372(0x33e)][_0x2c9372(0x490)](
          _0x2c9372(0x26d),
          _0x2c9372(0x2b5),
        );
    }, 0x64),
    setTimeout(() => {
      const _0x206b35 = _0x430fa9;
      _0x48d011["classList"][_0x206b35(0x490)](
        _0x206b35(0x539),
        "-translate-y-10",
      ),
        setTimeout(() => _0x48d011[_0x206b35(0x4df)](), 0x1f4);
    }, 0x1388);
}
function showGlobalModal(_0xf0e242, _0x34f680 = "Informasi") {
  const _0x511785 = _0x201e02,
    _0x3d0855 = document[_0x511785(0x33a)](_0x511785(0x44f)),
    _0x467ea8 = document[_0x511785(0x33a)](_0x511785(0x1a3)),
    _0x418994 = document["getElementById"](_0x511785(0x52b)),
    _0x4b7150 = document[_0x511785(0x33a)]("ios-modal-message");
  (_0x418994[_0x511785(0x3f0)] = _0x34f680),
    (_0x4b7150[_0x511785(0x3f0)] = _0xf0e242),
    _0x3d0855[_0x511785(0x33e)][_0x511785(0x4df)](_0x511785(0x304)),
    setTimeout(() => {
      const _0x21a5e4 = _0x511785;
      _0x3d0855[_0x21a5e4(0x33e)][_0x21a5e4(0x4df)](_0x21a5e4(0x539)),
        _0x467ea8[_0x21a5e4(0x33e)][_0x21a5e4(0x4df)](_0x21a5e4(0x577));
    }, 0xa);
}
function closeIosModal() {
  const _0x3bd84d = _0x201e02,
    _0x3a2d19 = document[_0x3bd84d(0x33a)](_0x3bd84d(0x44f)),
    _0x5dba78 = document[_0x3bd84d(0x33a)](_0x3bd84d(0x1a3));
  _0x3a2d19["classList"][_0x3bd84d(0x490)]("opacity-0"),
    _0x5dba78[_0x3bd84d(0x33e)][_0x3bd84d(0x490)](_0x3bd84d(0x577)),
    setTimeout(() => {
      const _0x30b39c = _0x3bd84d;
      _0x3a2d19[_0x30b39c(0x33e)][_0x30b39c(0x490)](_0x30b39c(0x304));
    }, 0x12c);
}
async function loadFollowingCount(_0x3b9f52) {
  const _0x557ae2 = _0x201e02;
  try {
    const _0x2085ea = await fetch(
        _d("9kzs9pyvvy\x22sxq7my\x20x~9") + _0x3b9f52,
      ),
      _0x21f0c8 = await _0x2085ea[_0x557ae2(0x4d2)]();
    _0x21f0c8[_0x557ae2(0x3af)] &&
      (document[_0x557ae2(0x33a)](_0x557ae2(0x3a9))["textContent"] =
        _0x21f0c8[_0x557ae2(0x4be)] + "\x20Mengikuti");
  } catch (_0x1b054e) {
    console[_0x557ae2(0x241)](_0x1b054e);
  }
}
document["addEventListener"](_0x201e02(0x200), async () => {
  const _0x22a680 = _0x201e02;
  updateNavbarWishlistBadge(),
    await fetchUserData(),
    checkGlobalNotifications();
  if (_currentUser?.["id"]) loadFollowingCount(_currentUser["id"]);
  updateDeviceCount();
  const _0x58470f = _currentUser,
    _0x57dba8 = document[_0x22a680(0x33a)](_0x22a680(0x359));
  _0x57dba8 &&
    (_0x58470f && _0x58470f[_0x22a680(0x568)]
      ? ((_0x57dba8[_0x22a680(0x3f0)] = _0x58470f[_0x22a680(0x568)]),
        (_0x57dba8["href"] = _0x22a680(0x386)),
        _0x57dba8[_0x22a680(0x33e)][_0x22a680(0x490)](
          _0x22a680(0x47c),
          _0x22a680(0x2c3),
        ))
      : ((_0x57dba8["innerText"] = _0x22a680(0x1df)),
        (_0x57dba8[_0x22a680(0x3b7)] = "/AppNorthAuth")));
  const _0x37d2b9 = document[_0x22a680(0x33a)]("my-account-nav");
  _0x37d2b9 &&
    (_0x58470f && _0x58470f["username"]
      ? (_0x37d2b9["classList"][_0x22a680(0x4df)]("hidden"),
        _0x37d2b9[_0x22a680(0x33e)][_0x22a680(0x490)](_0x22a680(0x1d4)))
      : (_0x37d2b9["classList"][_0x22a680(0x4df)](_0x22a680(0x1d4)),
        _0x37d2b9[_0x22a680(0x33e)][_0x22a680(0x490)](
          _0x22a680(0x304),
          _0x22a680(0x4eb),
        )));
  const _0x595a3e = document[_0x22a680(0x33a)]("mobile-auth-btn"),
    _0x405002 = document[_0x22a680(0x33a)](_0x22a680(0x35e)),
    _0x3b354a = document[_0x22a680(0x33a)](_0x22a680(0x4c6));
  _0x595a3e &&
    _0x405002 &&
    (_0x58470f && _0x58470f[_0x22a680(0x568)]
      ? ((_0x405002[_0x22a680(0x3f0)] = _0x22a680(0x1ee)),
        (_0x595a3e[_0x22a680(0x3b7)] = "#"),
        _0x595a3e["classList"][_0x22a680(0x4df)](
          "text-gray-700",
          _0x22a680(0x3f2),
        ),
        _0x595a3e["classList"]["add"](_0x22a680(0x4b5), "hover:text-red-700"),
        _0x3b354a &&
          (_0x3b354a[_0x22a680(0x33e)][_0x22a680(0x4df)](
            "text-gray-400",
            _0x22a680(0x40f),
          ),
          _0x3b354a[_0x22a680(0x33e)][_0x22a680(0x490)](_0x22a680(0x4b5))),
        _0x595a3e[_0x22a680(0x41c)](_0x22a680(0x461), window[_0x22a680(0x3b3)]))
      : ((_0x405002["innerText"] = "Sign\x20Up"),
        (_0x595a3e[_0x22a680(0x3b7)] = _0x22a680(0x27c))));
  if (!_0x58470f || !_0x58470f[_0x22a680(0x568)]) {
    const _0x22b4ba = document["getElementById"](_0x22a680(0x315));
    _0x22b4ba && (_0x22b4ba[_0x22a680(0x2e3)][_0x22a680(0x2f6)] = "none");
  }
  const _0x415c47 = new URLSearchParams(window[_0x22a680(0x43b)]["search"]),
    _0x2f76ec = _0x415c47[_0x22a680(0x524)](_0x22a680(0x1de));
  _0x2f76ec && ACCOUNT_TAB_TITLES[_0x2f76ec] && switchAccountTab(_0x2f76ec);
}),
  window[_0x201e02(0x41c)](_0x201e02(0x52f), () => {
    const _0x157276 = _0x201e02,
      _0x39d1b1 = new URLSearchParams(window["location"]["search"]),
      _0x3862cf = _0x39d1b1[_0x157276(0x524)](_0x157276(0x1de));
    _0x3862cf && ACCOUNT_TAB_TITLES[_0x3862cf] && switchAccountTab(_0x3862cf);
  }),
  (window["openSellerRegistration"] = function () {
    const _0x35f862 = _0x201e02,
      _0x11b8b3 = /Android|iPhone|iPad|iPod|Mobile/i[_0x35f862(0x2ed)](
        navigator[_0x35f862(0x2d0)],
      );
    if (_0x11b8b3) {
      showIosModal(
        "Pendaftaran\x20Seller\x20hanya\x20tersedia\x20di\x20Desktop\x20atau\x20Mode\x20Desktop\x20Browser.",
      );
      return;
    }
    window[_0x35f862(0x43b)][_0x35f862(0x3b7)] = _0x35f862(0x496);
  }),
  document["addEventListener"]("DOMContentLoaded", () => {
    const _0x306b82 = _0x201e02;
    document[_0x306b82(0x33a)]("open-seller-btn")?.[_0x306b82(0x41c)](
      _0x306b82(0x461),
      window[_0x306b82(0x412)],
    );
    const _0x423c83 = localStorage[_0x306b82(0x57a)](
      window["STORAGE_KEYS"][_0x306b82(0x41e)],
    );
    _0x423c83 === _0x306b82(0x2ad) &&
      (document[_0x306b82(0x33a)](_0x306b82(0x406))?.[_0x306b82(0x33e)]["add"](
        _0x306b82(0x304),
      ),
      document[_0x306b82(0x33a)](_0x306b82(0x589))?.[_0x306b82(0x33e)][
        _0x306b82(0x4df)
      ]("hidden"));
  });
let selectedTopupAmount = 0x0;
function formatRupiah(_0x2b741) {
  const _0x5deb2b = _0x201e02;
  return _0x2b741[_0x5deb2b(0x2b3)]()["replace"](/\B(?=(\d{3})+(?!\d))/g, ".");
}
function selectTopupNominal(_0x28b3fd, _0x584694) {
  const _0x1b1805 = _0x201e02;
  selectedTopupAmount = _0x28b3fd;
  const _0x5f13d0 = document[_0x1b1805(0x33a)](_0x1b1805(0x337));
  (_0x5f13d0[_0x1b1805(0x21b)] = formatRupiah(_0x28b3fd)),
    document[_0x1b1805(0x3df)](".topup-nominal-btn")[_0x1b1805(0x2e9)](
      (_0x28fe15) =>
        _0x28fe15[_0x1b1805(0x33e)][_0x1b1805(0x4df)](
          _0x1b1805(0x3d1),
          _0x1b1805(0x3bd),
          _0x1b1805(0x450),
          _0x1b1805(0x473),
        ),
    ),
    _0x584694["classList"][_0x1b1805(0x490)](
      _0x1b1805(0x3d1),
      _0x1b1805(0x3bd),
      _0x1b1805(0x450),
      _0x1b1805(0x473),
    ),
    updateTopupSummary();
}
function onCustomAmountInput(_0x41dabb) {
  const _0x3f33d7 = _0x201e02;
  document["querySelectorAll"](_0x3f33d7(0x17a))[_0x3f33d7(0x2e9)](
    (_0x5e36a2) =>
      _0x5e36a2[_0x3f33d7(0x33e)][_0x3f33d7(0x4df)](
        "border-[#DF414F]",
        _0x3f33d7(0x3bd),
        "ring",
        "ring-[#DF414F]",
      ),
  );
  const _0x4b2085 = document[_0x3f33d7(0x33a)](_0x3f33d7(0x337)),
    _0x26749d = _0x41dabb["replace"](/\D/g, "");
  (selectedTopupAmount = parseInt(_0x26749d) || 0x0),
    _0x26749d &&
      ((_0x4b2085[_0x3f33d7(0x21b)] = formatRupiah(parseInt(_0x26749d))),
      _0x4b2085[_0x3f33d7(0x3e6)](
        _0x4b2085[_0x3f33d7(0x21b)][_0x3f33d7(0x353)],
        _0x4b2085["value"][_0x3f33d7(0x353)],
      )),
    updateTopupSummary();
}
function updateTopupSummary() {
  const _0x2cd7dc = _0x201e02,
    _0x5d3c23 = selectedTopupAmount,
    _0x538e60 = document["getElementById"](_0x2cd7dc(0x1fb));
  if (!_0x5d3c23 || _0x5d3c23 < 0x2710) {
    _0x538e60["classList"][_0x2cd7dc(0x490)]("hidden");
    return;
  }
  _0x538e60["classList"][_0x2cd7dc(0x4df)]("hidden"),
    (document[_0x2cd7dc(0x33a)](_0x2cd7dc(0x1a9))[_0x2cd7dc(0x20a)] =
      _0x2cd7dc(0x251) +
      parseInt(_0x5d3c23)["toLocaleString"](_0x2cd7dc(0x1d3))),
    (document[_0x2cd7dc(0x33a)](_0x2cd7dc(0x250))["textContent"] =
      _0x2cd7dc(0x251) +
      (parseInt(_0x5d3c23) + 0x3e8)[_0x2cd7dc(0x4e4)](_0x2cd7dc(0x1d3)));
}
function updateNorthpayBalanceUI(_0x5a8bab) {
  const _0x3db705 = _0x201e02,
    _0x35644a = "Rp\x20" + parseInt(_0x5a8bab)["toLocaleString"]("id-ID"),
    _0x31f6f3 = document["getElementById"](_0x3db705(0x487)),
    _0x4483c6 = document[_0x3db705(0x33a)]("mobile-northpay-balance"),
    _0x4c8a02 = document[_0x3db705(0x33a)]("sidebar-northpay-balance"),
    _0x411827 = document[_0x3db705(0x33a)](_0x3db705(0x54a)),
    _0x12bbbc = document[_0x3db705(0x33a)]("transfer-balance-display");
  if (_0x31f6f3) _0x31f6f3["textContent"] = _0x35644a;
  if (_0x4483c6) _0x4483c6["textContent"] = _0x35644a;
  if (_0x4c8a02) _0x4c8a02[_0x3db705(0x20a)] = "(" + _0x35644a + ")";
  if (_0x411827) _0x411827[_0x3db705(0x20a)] = _0x35644a;
  if (_0x12bbbc) _0x12bbbc["textContent"] = _0x35644a;
}
async function loadNorthpayBalance() {
  const _0x1b64bb = _0x201e02;
  try {
    const _0x355c9a = await fetch(_d(_0x1b64bb(0x167)), {
        credentials: _0x1b64bb(0x49f),
      }),
      _0x3f9feb = await _0x355c9a[_0x1b64bb(0x4d2)]();
    if (_0x3f9feb[_0x1b64bb(0x3af)])
      updateNorthpayBalanceUI(_0x3f9feb[_0x1b64bb(0x19b)] || 0x0);
  } catch (_0x583815) {}
}
async function loadNorthpayData() {
  const _0x49b75c = _0x201e02;
  try {
    const [_0x596cc4, _0x476eea] = await Promise[_0x49b75c(0x387)]([
        fetch(_d(_0x49b75c(0x167)), { credentials: "include" }),
        fetch(_d(_0x49b75c(0x4dd)), { credentials: _0x49b75c(0x49f) }),
      ]),
      _0x2d7cf4 = await _0x596cc4[_0x49b75c(0x4d2)]();
    if (_0x2d7cf4[_0x49b75c(0x3af)]) {
      const _0x3abe02 = _0x2d7cf4[_0x49b75c(0x19b)] || 0x0;
      updateNorthpayBalanceUI(_0x3abe02);
      const _0x3ea7d4 = new Date(),
        _0x30e745 = _0x3ea7d4[_0x49b75c(0x48b)]()
          [_0x49b75c(0x2b3)]()
          ["padStart"](0x2, "0"),
        _0x4a31e4 = _0x3ea7d4[_0x49b75c(0x483)]()
          [_0x49b75c(0x2b3)]()
          [_0x49b75c(0x329)](0x2, "0"),
        _0xa2c2cb = [
          _0x49b75c(0x28f),
          _0x49b75c(0x19d),
          _0x49b75c(0x1bc),
          _0x49b75c(0x2d5),
          _0x49b75c(0x1af),
          _0x49b75c(0x4a0),
          "Sabtu",
        ],
        _0x55a5bf = [
          _0x49b75c(0x171),
          "Februari",
          _0x49b75c(0x371),
          _0x49b75c(0x574),
          "Mei",
          _0x49b75c(0x2ca),
          _0x49b75c(0x531),
          _0x49b75c(0x257),
          _0x49b75c(0x246),
          _0x49b75c(0x4ee),
          _0x49b75c(0x3cf),
          "Desember",
        ],
        _0x5e7ab6 = document["getElementById"](_0x49b75c(0x284));
      if (_0x5e7ab6)
        _0x5e7ab6[_0x49b75c(0x20a)] =
          _0x49b75c(0x2a1) +
          _0x30e745 +
          ":" +
          _0x4a31e4 +
          "\x20WIB,\x20" +
          _0xa2c2cb[_0x3ea7d4[_0x49b75c(0x409)]()] +
          "\x20" +
          _0x3ea7d4[_0x49b75c(0x368)]() +
          "\x20" +
          _0x55a5bf[_0x3ea7d4[_0x49b75c(0x35c)]()] +
          "\x20" +
          _0x3ea7d4[_0x49b75c(0x2d9)]();
    }
    if (!northpayHistoryLoaded || !historyCache[_0x49b75c(0x353)]) {
      const _0x9c8dae = await _0x476eea[_0x49b75c(0x4d2)]();
      _0x9c8dae[_0x49b75c(0x3af)] &&
        ((northpayHistoryLoaded = !![]),
        (showingAllHistory = ![]),
        (historyCache = _0x9c8dae["history"] || []),
        (historyTotal = _0x9c8dae[_0x49b75c(0x4be)] || 0x0),
        renderNorthpayHistory());
    }
  } catch (_0x38bfb2) {
    console[_0x49b75c(0x241)](_0x49b75c(0x52c), _0x38bfb2);
  }
}
let northpayHistoryLoaded = ![],
  showingAllHistory = ![],
  historyCache = [],
  historyTotal = 0x0;
function renderNorthpayHistory() {
  const _0x120829 = _0x201e02,
    _0xaaf1a1 = document[_0x120829(0x33a)](_0x120829(0x282));
  if (!_0xaaf1a1) return;
  const _0x1c0b0c = document[_0x120829(0x33a)]("lihat-semua-btn");
  if (!historyCache || historyCache[_0x120829(0x353)] === 0x0) {
    _0xaaf1a1["innerHTML"] = _0x120829(0x526);
    if (_0x1c0b0c)
      _0x1c0b0c[_0x120829(0x33e)][_0x120829(0x490)](_0x120829(0x304));
    return;
  }
  const _0x3ca131 = showingAllHistory
    ? historyCache
    : historyCache[_0x120829(0x194)](0x0, 0x5);
  (_0xaaf1a1[_0x120829(0x235)] = _0x3ca131[_0x120829(0x2e8)]((_0xf4e070) => {
    const _0x5e6d77 = _0x120829,
      _0x3c6045 = {
        pending: "Menunggu",
        success: _0x5e6d77(0x24f),
        cancelled: _0x5e6d77(0x4e8),
      },
      _0x396548 = {
        pending: _0x5e6d77(0x535),
        success: _0x5e6d77(0x50b),
        cancelled: "text-red-500",
      },
      _0x47a6be = new Date(_0xf4e070[_0x5e6d77(0x1bd)]),
      _0x1928ec = _0x47a6be[_0x5e6d77(0x460)](_0x5e6d77(0x1d3), {
        hour: _0x5e6d77(0x16e),
        minute: _0x5e6d77(0x16e),
      }),
      _0x53f2a1 = _0x47a6be[_0x5e6d77(0x580)](_0x5e6d77(0x1d3), {
        day: _0x5e6d77(0x4e3),
        month: _0x5e6d77(0x358),
        year: _0x5e6d77(0x4e3),
      });
    return (
      _0x5e6d77(0x56a) +
      parseInt(_0xf4e070["amount"])[_0x5e6d77(0x4e4)](_0x5e6d77(0x1d3)) +
      _0x5e6d77(0x400) +
      _0x53f2a1 +
      "\x20" +
      _0x1928ec +
      _0x5e6d77(0x2b4) +
      (_0x396548[_0xf4e070[_0x5e6d77(0x3b4)]] || "text-gray-500") +
      "\x22>" +
      (_0x3c6045[_0xf4e070[_0x5e6d77(0x3b4)]] || _0xf4e070[_0x5e6d77(0x3b4)]) +
      _0x5e6d77(0x391)
    );
  })[_0x120829(0x24e)]("")),
    _0x1c0b0c &&
      (_0x1c0b0c[_0x120829(0x33e)][_0x120829(0x4df)](_0x120829(0x304)),
      _0x1c0b0c[_0x120829(0x33e)][_0x120829(0x2de)](
        _0x120829(0x304),
        historyCache["length"] <= 0x5,
      ),
      (_0x1c0b0c["textContent"] = showingAllHistory
        ? _0x120829(0x48f)
        : "Lihat\x20Semua"),
      (_0x1c0b0c[_0x120829(0x411)] = showingAllHistory
        ? resetNorthpayHistory
        : loadAllNorthpayHistory));
}
async function loadAllNorthpayHistory() {
  const _0x1338f5 = _0x201e02;
  try {
    const _0x1c8bfa = await fetch(_d(_0x1338f5(0x553)), {
        credentials: "include",
      }),
      _0x278ff2 = await _0x1c8bfa[_0x1338f5(0x4d2)]();
    _0x278ff2[_0x1338f5(0x3af)] &&
      ((historyCache = _0x278ff2[_0x1338f5(0x25f)] || []),
      (historyTotal = _0x278ff2[_0x1338f5(0x4be)] || 0x0),
      (showingAllHistory = !![]),
      renderNorthpayHistory());
  } catch (_0x333a97) {
    console[_0x1338f5(0x241)](_0x1338f5(0x536), _0x333a97);
  }
}
function resetNorthpayHistory() {
  (showingAllHistory = ![]), renderNorthpayHistory();
}
async function getCsrfToken() {
  const _0x58b80b = _0x201e02;
  try {
    const _0x4df84 = await fetch(_d("9kzs9m}|p7~yuox"), {
        credentials: _0x58b80b(0x49f),
      }),
      _0x48ae59 = await _0x4df84["json"]();
    if (_0x48ae59[_0x58b80b(0x3af)] && _0x48ae59["csrfToken"])
      return (
        localStorage[_0x58b80b(0x1dc)](
          window[_0x58b80b(0x172)][_0x58b80b(0x50a)],
          _0x48ae59["csrfToken"],
        ),
        _0x48ae59[_0x58b80b(0x3a1)]
      );
  } catch (_0x41575f) {
    console[_0x58b80b(0x241)](_0x58b80b(0x276), _0x41575f);
  }
  return null;
}
function showUserTopupSuccess(_0x3cb5ca) {
  const _0x3c221f = _0x201e02;
  var _0x4be7f6 = document["getElementById"](_0x3c221f(0x4a5));
  if (!_0x4be7f6) return;
  var _0xd6db62 = document["getElementById"]("topup-success-overlay");
  if (_0xd6db62) _0xd6db62[_0x3c221f(0x4df)]();
  var _0x53e738 = new Intl[_0x3c221f(0x45a)](_0x3c221f(0x1d3))[
      _0x3c221f(0x4a6)
    ](_0x3cb5ca[_0x3c221f(0x555)]),
    _0x475409 = new Date(_0x3cb5ca[_0x3c221f(0x564)])[_0x3c221f(0x4e4)](
      "id-ID",
      {
        day: "2-digit",
        month: _0x3c221f(0x576),
        year: _0x3c221f(0x4e3),
        hour: _0x3c221f(0x16e),
        minute: _0x3c221f(0x16e),
      },
    ),
    _0x4fe628 = document[_0x3c221f(0x325)]("div");
  (_0x4fe628["id"] = _0x3c221f(0x46f)),
    (_0x4fe628["style"][_0x3c221f(0x18b)] = _0x3c221f(0x319)),
    (_0x4fe628[_0x3c221f(0x235)] =
      _0x3c221f(0x370) +
      _0x3c221f(0x202) +
      _0x3c221f(0x1a7) +
      "<div\x20class=\x22relative\x20z-10\x20flex\x20flex-col\x20items-center\x20text-center\x22>" +
      "<div\x20class=\x22w-20\x20h-20\x20rounded-full\x20bg-white\x20flex\x20items-center\x20justify-center\x20shadow-lg\x20mb-4\x22>" +
      _0x3c221f(0x432) +
      _0x3c221f(0x312) +
      "<h1\x20class=\x22text-black\x20text-[22px]\x20font-bold\x22>Pembayaran\x20Berhasil</h1>" +
      _0x3c221f(0x4ea) +
      _0x3c221f(0x2b7) +
      _0x3c221f(0x546) +
      _0x3c221f(0x4c7) +
      _0x3c221f(0x517) +
      _0x3c221f(0x1f6) +
      escapeHtml(_0x3cb5ca[_0x3c221f(0x417)]) +
      _0x3c221f(0x506) +
      _0x3c221f(0x2d2) +
      _0x3c221f(0x312) +
      _0x3c221f(0x476) +
      "<div\x20class=\x22flex\x20items-center\x20justify-between\x22>" +
      _0x3c221f(0x275) +
      escapeHtml(_0x3cb5ca[_0x3c221f(0x372)]) +
      _0x3c221f(0x3e5) +
      _0x3c221f(0x376) +
      escapeHtml(_0x3cb5ca[_0x3c221f(0x3cd)]) +
      _0x3c221f(0x586) +
      _0x3c221f(0x2b7) +
      _0x3c221f(0x3ec) +
      _0x3c221f(0x2b2) +
      _0x475409 +
      "</span></div>" +
      "<div\x20class=\x22flex\x20items-center\x20justify-between\x22><span\x20class=\x22text-[13px]\x20text-gray-500\x22>Metode</span><span\x20class=\x22text-[13px]\x20font-medium\x20text-gray-700\x22>QRIS</span></div>" +
      "<div\x20class=\x22flex\x20items-center\x20justify-between\x22><span\x20class=\x22text-[13px]\x20text-gray-500\x22>Jumlah\x20Top-Up</span><span\x20class=\x22text-[13px]\x20font-medium\x20text-gray-700\x22>Rp\x20" +
      _0x53e738 +
      _0x3c221f(0x2da) +
      _0x3c221f(0x4e7) +
      _0x53e738 +
      _0x3c221f(0x2da) +
      _0x3c221f(0x2b7) +
      _0x3c221f(0x51e) +
      _0x3c221f(0x21c) +
      "<div\x20class=\x22flex\x20items-center\x20justify-center\x20gap-6\x22>" +
      "<button\x20class=\x22share-btn\x20flex\x20flex-col\x20items-center\x20gap-1\x22\x20data-platform=\x22share\x22>" +
      _0x3c221f(0x34e) +
      _0x3c221f(0x174) +
      _0x3c221f(0x462) +
      _0x3c221f(0x185) +
      _0x3c221f(0x29f) +
      _0x3c221f(0x361) +
      _0x3c221f(0x217) +
      "<span\x20class=\x22text-[11px]\x20text-gray-500\x22>Unduh\x20PNG</span></button>" +
      _0x3c221f(0x37d) +
      _0x3c221f(0x3aa) +
      _0x3c221f(0x1f9)),
    _0x4be7f6[_0x3c221f(0x223)](_0x4fe628),
    (_0x4be7f6[_0x3c221f(0x2e3)][_0x3c221f(0x420)] = _0x3c221f(0x304)),
    setTimeout(function () {
      const _0x1cee9a = _0x3c221f;
      var _0x415497 = document[_0x1cee9a(0x33a)](_0x1cee9a(0x554));
      if (_0x415497)
        _0x415497[_0x1cee9a(0x411)] = function () {
          const _0x57c819 = _0x1cee9a;
          _0x4fe628[_0x57c819(0x4df)](),
            (_0x4be7f6[_0x57c819(0x2e3)][_0x57c819(0x420)] = "");
        };
      document[_0x1cee9a(0x3df)](".share-btn")[_0x1cee9a(0x2e9)](
        function (_0x150981) {
          _0x150981["onclick"] = function () {
            handleTopupShare(_0x150981, _0x3cb5ca, _0x53e738);
          };
        },
      );
    }, 0x64);
}
async function handleTopupShare(_0x281d0b, _0x3cd772, _0x2c5683) {
  const _0x541a81 = _0x201e02;
  var _0x36972d = _0x281d0b["dataset"][_0x541a81(0x310)],
    _0x353cc8 =
      "TOP-UP\x20NORTHPAY\x0a\x0a" +
      _0x541a81(0x469) +
      _0x3cd772[_0x541a81(0x372)] +
      "\x0a" +
      _0x541a81(0x55e) +
      _0x3cd772[_0x541a81(0x3cd)] +
      "\x0a" +
      _0x541a81(0x57d) +
      _0x2c5683 +
      "\x0a" +
      "Status:\x20SUCCESS";
  try {
    if (_0x36972d === _0x541a81(0x522)) {
      await navigator[_0x541a81(0x1c7)][_0x541a81(0x3fa)](_0x353cc8),
        showIosModal(_0x541a81(0x3c0));
      return;
    }
    if (_0x36972d === "download") {
      var _0x2d4064 = document["getElementById"]("topup-success-page");
      if (_0x2d4064 && typeof html2canvas !== _0x541a81(0x3a2))
        try {
          var _0x4a8d70 = await html2canvas(_0x2d4064, {
            scale: 0x2,
            useCORS: !![],
            allowTaint: ![],
            backgroundColor: _0x541a81(0x183),
            logging: ![],
            imageTimeout: 0x1388,
            removeContainer: !![],
          });
          _0x4a8d70[_0x541a81(0x2a4)](
            function (_0x386dcc) {
              const _0x3e8e97 = _0x541a81;
              var _0x9cd931 = URL[_0x3e8e97(0x1ae)](_0x386dcc),
                _0x637390 = document[_0x3e8e97(0x325)]("a");
              (_0x637390[_0x3e8e97(0x3b7)] = _0x9cd931),
                (_0x637390["download"] =
                  _0x3e8e97(0x224) +
                  _0x3cd772[_0x3e8e97(0x417)] +
                  _0x3e8e97(0x290)),
                _0x637390[_0x3e8e97(0x461)](),
                URL[_0x3e8e97(0x169)](_0x9cd931);
            },
            _0x541a81(0x493),
            0.92,
          );
        } catch (_0x2a2c51) {
          console["log"](_0x2a2c51), showIosModal(_0x541a81(0x520));
        }
      else showIosModal(_0x541a81(0x1a8));
      return;
    }
    if (_0x36972d === _0x541a81(0x1a4))
      try {
        navigator[_0x541a81(0x1a4)]
          ? await navigator[_0x541a81(0x1a4)]({
              title: _0x541a81(0x39b),
              text: _0x353cc8,
            })
          : (await navigator[_0x541a81(0x1c7)][_0x541a81(0x3fa)](_0x353cc8),
            showIosModal(_0x541a81(0x18d)));
      } catch (_0x4ae4cc) {
        console["log"](_0x4ae4cc);
      }
  } catch (_0x254401) {
    console[_0x541a81(0x416)](_0x254401), showIosModal(_0x541a81(0x4fd));
  }
}
async function submitNorthpayTopup() {
  const _0x434d5d = _0x201e02;
  let _0x44ba77 = await getCsrfToken(),
    _0x246053 = selectedTopupAmount;
  const _0x382b04 = parseInt(
    document["getElementById"]("topup-custom-amount")["value"],
  );
  if (_0x382b04 && _0x382b04 >= 0x2710) _0x246053 = _0x382b04;
  if (!_0x246053 || _0x246053 < 0x2710 || _0x246053 > 0x7a120)
    return showIosModal(_0x434d5d(0x19e));
  const _0x589384 = document[_0x434d5d(0x33a)]("btn-topup");
  (_0x589384["disabled"] = !![]), (_0x589384["textContent"] = _0x434d5d(0x495));
  try {
    const _0x579d83 = { "Content-Type": _0x434d5d(0x518) };
    if (_0x44ba77) _0x579d83[_0x434d5d(0x480)] = _0x44ba77;
    const _0x5075f5 = await fetch(_d(_0x434d5d(0x3c8)), {
        method: "POST",
        credentials: _0x434d5d(0x49f),
        headers: _0x579d83,
        body: JSON["stringify"]({ amount: _0x246053 }),
      }),
      _0x220c7a = await _0x5075f5["json"]();
    _0x220c7a[_0x434d5d(0x3af)]
      ? (bukaModalPembayaran({
          mode: "topup",
          amount: _0x246053,
          requestId: _0x220c7a[_0x434d5d(0x417)],
        }),
        loadNorthpayData(),
        (selectedTopupAmount = 0x0),
        document[_0x434d5d(0x3df)](_0x434d5d(0x17a))[_0x434d5d(0x2e9)](
          (_0x58700e) =>
            _0x58700e[_0x434d5d(0x33e)][_0x434d5d(0x4df)](
              _0x434d5d(0x3d1),
              _0x434d5d(0x3bd),
              _0x434d5d(0x450),
              _0x434d5d(0x473),
            ),
        ),
        (document[_0x434d5d(0x33a)](_0x434d5d(0x337))[_0x434d5d(0x21b)] = ""))
      : showIosModal(_0x220c7a["message"] || _0x434d5d(0x33d));
  } catch (_0x34aade) {
    showIosModal("Terjadi\x20kesalahan,\x20coba\x20lagi");
  } finally {
    (_0x589384[_0x434d5d(0x2cf)] = ![]),
      (_0x589384[_0x434d5d(0x20a)] = _0x434d5d(0x291));
  }
}
let transferMethods = [],
  selectedTransferMethod = null,
  selectedTransferAmount = 0x0,
  showingAllTransferHistory = ![],
  transferHistoryCache = [],
  transferHistoryTotal = 0x0,
  transferMethodsCache = null,
  transferMoreBank = ![],
  transferMoreEwallet = ![],
  transferExpandMode = null;
async function loadTransferSection() {
  const _0x28e75e = _0x201e02;
  try {
    const _0x143157 = await fetch(_d("9kzs9xy|~rzk$9lkvkxmo"), {
        credentials: _0x28e75e(0x49f),
      }),
      _0xf8b15e = await _0x143157["json"]();
    if (_0xf8b15e[_0x28e75e(0x3af)]) {
      const _0x4c02fa = _0xf8b15e[_0x28e75e(0x19b)] || 0x0,
        _0x5ccfb5 = document["getElementById"](_0x28e75e(0x1ca));
      if (_0x5ccfb5)
        _0x5ccfb5["textContent"] =
          _0x28e75e(0x251) +
          parseInt(_0x4c02fa)["toLocaleString"](_0x28e75e(0x1d3));
    }
    if (!transferMethodsCache) {
      const _0x3794d4 = await fetch(_d("9kzs9xy|~rzk$9~|kx}po|9wo~ryn}"), {
          credentials: _0x28e75e(0x49f),
        }),
        _0x1eddca = await _0x3794d4[_0x28e75e(0x4d2)]();
      if (_0x1eddca[_0x28e75e(0x3af)])
        transferMethodsCache = _0x1eddca[_0x28e75e(0x32b)] || [];
      (transferMethods = transferMethodsCache || []), renderTransferMethods();
    } else transferMethods = transferMethodsCache;
    if (!transferHistoryLoaded || !transferHistoryCache[_0x28e75e(0x353)]) {
      const _0x51c4e8 = await fetch(_d(_0x28e75e(0x213)), {
          credentials: "include",
        }),
        _0x482c3b = await _0x51c4e8["json"]();
      _0x482c3b[_0x28e75e(0x3af)] &&
        ((transferHistoryLoaded = !![]),
        (showingAllTransferHistory = ![]),
        (transferHistoryCache = _0x482c3b[_0x28e75e(0x25f)] || []),
        (transferHistoryTotal = _0x482c3b["total"] || 0x0),
        renderTransferHistory());
    }
  } catch (_0x490123) {
    console[_0x28e75e(0x241)](_0x28e75e(0x57e), _0x490123);
  }
}
let transferHistoryLoaded = ![];
function renderTransferMethods() {
  const _0x5c3d2d = _0x201e02,
    _0x4bbd25 = ((document["getElementById"]("transfer-method-search") || {})[
      _0x5c3d2d(0x21b)
    ] || "")[_0x5c3d2d(0x455)](),
    _0x7821db = transferMethods[_0x5c3d2d(0x21a)](
      (_0x203dc8) =>
        _0x203dc8[_0x5c3d2d(0x352)] === _0x5c3d2d(0x492) &&
        _0x203dc8[_0x5c3d2d(0x302)]
          [_0x5c3d2d(0x455)]()
          [_0x5c3d2d(0x4d0)](_0x4bbd25),
    ),
    _0x17704e = transferMethods[_0x5c3d2d(0x21a)](
      (_0x24303c) =>
        _0x24303c[_0x5c3d2d(0x352)] === _0x5c3d2d(0x298) &&
        _0x24303c[_0x5c3d2d(0x302)]
          ["toLowerCase"]()
          [_0x5c3d2d(0x4d0)](_0x4bbd25),
    ),
    _0x3952be = document[_0x5c3d2d(0x33a)](_0x5c3d2d(0x573)),
    _0x9703dd = document[_0x5c3d2d(0x33a)](_0x5c3d2d(0x253)),
    _0x59b5b9 = document[_0x5c3d2d(0x33a)](_0x5c3d2d(0x3d8)),
    _0x12c20d = document[_0x5c3d2d(0x33a)]("transfer-more-ewallet"),
    _0x5e3415 = document["querySelectorAll"](_0x5c3d2d(0x514));
  _0x5e3415["forEach"]((_0x4ee58d) => {
    const _0xa04ee = _0x5c3d2d;
    _0x4ee58d[_0xa04ee(0x33e)][_0xa04ee(0x4df)](_0xa04ee(0x304)),
      _0x4ee58d[_0xa04ee(0x33e)][_0xa04ee(0x4df)](_0xa04ee(0x2c8));
  }),
    _0x3952be[_0x5c3d2d(0x33e)][_0x5c3d2d(0x4df)](_0x5c3d2d(0x239)),
    _0x9703dd[_0x5c3d2d(0x33e)][_0x5c3d2d(0x4df)](_0x5c3d2d(0x239)),
    _0x3952be["classList"]["remove"](_0x5c3d2d(0x393), _0x5c3d2d(0x32f)),
    _0x9703dd[_0x5c3d2d(0x33e)]["remove"](_0x5c3d2d(0x393), _0x5c3d2d(0x32f));
  const _0x451ec0 = (_0x27532b) =>
      _0x5c3d2d(0x54b) +
      _0x27532b["id"] +
      ",\x20this)\x22\x20data-method-id=\x22" +
      _0x27532b["id"] +
      _0x5c3d2d(0x36c) +
      (selectedTransferMethod &&
      selectedTransferMethod["id"] === _0x27532b["id"]
        ? _0x5c3d2d(0x3bd)
        : _0x5c3d2d(0x509)) +
      "\x22>\x0a\x20\x20\x20\x20\x20\x20<img\x20src=\x22" +
      escapeHtml(_0x27532b[_0x5c3d2d(0x1ac)]) +
      _0x5c3d2d(0x46a) +
      escapeHtml(_0x27532b[_0x5c3d2d(0x302)]) +
      _0x5c3d2d(0x1c4) +
      (_0x27532b[_0x5c3d2d(0x352)] === _0x5c3d2d(0x492) ? "10049" : "44948") +
      "&format=png&color=737373\x27\x22>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex-1\x20min-w-0\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22text-sm\x20font-semibold\x20text-gray-800\x22>" +
      escapeHtml(_0x27532b["method_name"]) +
      "</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22text-[10px]\x20text-gray-400\x22>Biaya\x20admin\x20Rp\x20" +
      parseInt(_0x27532b[_0x5c3d2d(0x3dc)])["toLocaleString"]("id-ID") +
      _0x5c3d2d(0x4c1),
    _0xe26ba0 = (_0x2ad571) =>
      "<button\x20type=\x22button\x22\x20onclick=\x22selectTransferMethod(" +
      _0x2ad571["id"] +
      _0x5c3d2d(0x426) +
      _0x2ad571["id"] +
      "\x22\x20class=\x22transfer-method-btn\x20flex\x20flex-col\x20items-center\x20gap-1.5\x20p-3\x20border\x20transition-all\x20" +
      (selectedTransferMethod &&
      selectedTransferMethod["id"] === _0x2ad571["id"]
        ? "border-[#DF414F]\x20bg-[#DF414F]/5"
        : _0x5c3d2d(0x2e7)) +
      "\x22>\x0a\x20\x20\x20\x20\x20\x20<img\x20src=\x22" +
      escapeHtml(_0x2ad571["logo"]) +
      _0x5c3d2d(0x48e) +
      escapeHtml(_0x2ad571["method_name"]) +
      _0x5c3d2d(0x1c4) +
      (_0x2ad571[_0x5c3d2d(0x352)] === _0x5c3d2d(0x492) ? "10049" : "44948") +
      _0x5c3d2d(0x3d3) +
      escapeHtml(_0x2ad571["method_name"]) +
      _0x5c3d2d(0x303) +
      parseInt(_0x2ad571[_0x5c3d2d(0x3dc)])[_0x5c3d2d(0x4e4)](
        _0x5c3d2d(0x1d3),
      ) +
      "</span>\x0a\x20\x20\x20\x20</button>";
  if (transferExpandMode === _0x5c3d2d(0x492)) {
    _0x5e3415[_0x5c3d2d(0x2e9)]((_0x39dbea) =>
      _0x39dbea[_0x5c3d2d(0x33e)][_0x5c3d2d(0x490)](_0x5c3d2d(0x304)),
    ),
      _0x5e3415[0x0]["classList"][_0x5c3d2d(0x4df)](_0x5c3d2d(0x304)),
      _0x5e3415[0x0][_0x5c3d2d(0x33e)][_0x5c3d2d(0x490)]("col-span-2"),
      _0x12c20d[_0x5c3d2d(0x33e)][_0x5c3d2d(0x490)](_0x5c3d2d(0x304)),
      _0x3952be[_0x5c3d2d(0x33e)][_0x5c3d2d(0x490)]("grid"),
      (_0x3952be["innerHTML"] =
        _0x7821db["length"] > 0x0
          ? "<div\x20class=\x22border\x20border-gray-100\x20divide-y\x20divide-gray-50\x22>" +
            _0x7821db[_0x5c3d2d(0x2e8)](_0x451ec0)[_0x5c3d2d(0x24e)]("") +
            "</div>"
          : "<div\x20class=\x22text-center\x20text-gray-400\x20text-[11px]\x20py-4\x22>Tidak\x20ada\x20bank</div>"),
      (_0x59b5b9[_0x5c3d2d(0x20a)] = _0x5c3d2d(0x3ab)),
      _0x59b5b9["classList"][_0x5c3d2d(0x4df)]("hidden");
    return;
  }
  if (transferExpandMode === _0x5c3d2d(0x298)) {
    _0x5e3415[_0x5c3d2d(0x2e9)]((_0x54eb13) =>
      _0x54eb13["classList"][_0x5c3d2d(0x490)](_0x5c3d2d(0x304)),
    ),
      _0x5e3415[0x1][_0x5c3d2d(0x33e)]["remove"](_0x5c3d2d(0x304)),
      _0x5e3415[0x1][_0x5c3d2d(0x33e)][_0x5c3d2d(0x490)]("col-span-2"),
      _0x59b5b9[_0x5c3d2d(0x33e)][_0x5c3d2d(0x490)](_0x5c3d2d(0x304)),
      _0x9703dd[_0x5c3d2d(0x33e)]["add"](_0x5c3d2d(0x393)),
      (_0x9703dd["innerHTML"] =
        _0x17704e[_0x5c3d2d(0x353)] > 0x0
          ? _0x5c3d2d(0x201) +
            _0x17704e[_0x5c3d2d(0x2e8)](_0x451ec0)["join"]("") +
            _0x5c3d2d(0x312)
          : _0x5c3d2d(0x1b3)),
      (_0x12c20d[_0x5c3d2d(0x20a)] = _0x5c3d2d(0x3ab)),
      _0x12c20d[_0x5c3d2d(0x33e)][_0x5c3d2d(0x4df)](_0x5c3d2d(0x304));
    return;
  }
  const _0x3c548 = transferMoreBank ? _0x7821db : _0x7821db["slice"](0x0, 0x4),
    _0x4c2e19 = transferMoreEwallet
      ? _0x17704e
      : _0x17704e[_0x5c3d2d(0x194)](0x0, 0x4);
  _0x3952be[_0x5c3d2d(0x33e)][_0x5c3d2d(0x490)](
    _0x5c3d2d(0x393),
    _0x5c3d2d(0x32f),
    _0x5c3d2d(0x441),
  ),
    _0x9703dd["classList"][_0x5c3d2d(0x490)](
      _0x5c3d2d(0x393),
      _0x5c3d2d(0x32f),
      _0x5c3d2d(0x441),
    ),
    (_0x3952be["innerHTML"] =
      _0x3c548[_0x5c3d2d(0x353)] > 0x0
        ? _0x3c548[_0x5c3d2d(0x2e8)](_0xe26ba0)[_0x5c3d2d(0x24e)]("")
        : _0x5c3d2d(0x1e7)),
    (_0x9703dd[_0x5c3d2d(0x235)] =
      _0x4c2e19[_0x5c3d2d(0x353)] > 0x0
        ? _0x4c2e19[_0x5c3d2d(0x2e8)](_0xe26ba0)[_0x5c3d2d(0x24e)]("")
        : _0x5c3d2d(0x32a)),
    updateTransferAmountState();
  if (_0x59b5b9) {
    const _0x4d5e5f = _0x7821db[_0x5c3d2d(0x353)] > 0x4;
    _0x59b5b9["classList"]["toggle"](_0x5c3d2d(0x304), !_0x4d5e5f),
      (_0x59b5b9[_0x5c3d2d(0x20a)] = transferMoreBank
        ? _0x5c3d2d(0x48f)
        : "Lihat\x20Semua\x20Bank");
  }
  if (_0x12c20d) {
    const _0x3bd025 = _0x17704e[_0x5c3d2d(0x353)] > 0x4;
    _0x12c20d["classList"]["toggle"](_0x5c3d2d(0x304), !_0x3bd025),
      (_0x12c20d[_0x5c3d2d(0x20a)] = transferMoreEwallet
        ? _0x5c3d2d(0x48f)
        : "Lihat\x20Semua\x20E-Wallet");
  }
}
function toggleTransferMethodMore(_0x140b21) {
  transferExpandMode === _0x140b21
    ? (transferExpandMode = null)
    : ((transferExpandMode = _0x140b21),
      (transferMoreBank = ![]),
      (transferMoreEwallet = ![])),
    renderTransferMethods();
}
function onTransferMethodSearch(_0x7cd24f) {
  renderTransferMethods();
}
function selectTransferMethod(_0x48bf79, _0x224e64) {
  const _0x306b35 = _0x201e02,
    _0x217036 = transferMethods[_0x306b35(0x4e5)](
      (_0x45ee52) => _0x45ee52["id"] === _0x48bf79,
    );
  if (!_0x217036) return;
  (selectedTransferMethod = _0x217036),
    (document[_0x306b35(0x33a)]("transfer-method-id")[_0x306b35(0x21b)] =
      _0x217036["id"]),
    (document[_0x306b35(0x33a)](_0x306b35(0x1cd))[_0x306b35(0x21b)] =
      _0x217036["admin_fee"]),
    (document[_0x306b35(0x33a)]("transfer-method-name")[_0x306b35(0x21b)] =
      _0x217036[_0x306b35(0x302)]),
    (transferExpandMode = null),
    renderTransferMethods(),
    updateTransferAmountState(),
    updateTransferSummary();
  const _0x39c2e3 = document["getElementById"](_0x306b35(0x373));
  _0x39c2e3 &&
    (_0x39c2e3[_0x306b35(0x1f3)](),
    _0x39c2e3[_0x306b35(0x3e3)]({
      behavior: _0x306b35(0x44d),
      block: _0x306b35(0x394),
    }));
}
function onTransferAmountInput(_0x73ab96) {
  const _0x10ca84 = _0x201e02,
    _0x392dfb = _0x73ab96[_0x10ca84(0x477)](/\D/g, "");
  selectedTransferAmount = parseInt(_0x392dfb) || 0x0;
  const _0x79b569 = document[_0x10ca84(0x33a)](_0x10ca84(0x252));
  if (_0x392dfb)
    _0x79b569[_0x10ca84(0x21b)] =
      parseInt(_0x392dfb)["toLocaleString"]("id-ID");
  updateTransferAmountState(), updateTransferSummary();
}
function _0x4788() {
  const _0x2bf96c = [
    "rotate(0deg)",
    "get",
    "max",
    "<div\x20class=\x22text-center\x20text-gray-400\x20text-xs\x20py-8\x22>Belum\x20ada\x20riwayat\x20top\x20up</div>",
    "\x27)\x22\x20class=\x22text-[11px]\x20font-semibold\x20bg-[#DF414F]\x20text-white\x20px-4\x20py-1.5\x22>Pesanan\x20Selesai</button>",
    "finally",
    "<div\x20class=\x22flex\x20items-center\x20justify-between\x20px-4\x20py-3\x20border-b\x20border-gray-100\x22>",
    "<div\x20class=\x22px-4\x20py-3\x20border-t\x20border-gray-200\x20flex\x20items-center\x20justify-between\x20gap-2\x22>",
    "ios-modal-title",
    "Northpay\x20load\x20error:",
    "<div\x20class=\x22flex-1\x20overflow-y-auto\x22>",
    "Gagal\x20memuat\x20data\x20ulasan",
    "popstate",
    "Upload\x20foto\x20gagal",
    "Juli",
    "transfer-history-list",
    "#D1D5DB",
    "<label\x20class=\x22w-16\x20h-16\x20border\x20border-gray-300\x20flex\x20flex-col\x20items-center\x20justify-center\x20cursor-pointer\x20text-gray-400\x22>",
    "text-yellow-600",
    "Load\x20all\x20history\x20error:",
    "<div\x20class=\x22flex-1\x20min-w-0\x22>",
    "\x20@Coordinates:",
    "opacity-0",
    "<span>Belum\x20ada\x20resi</span>",
    "origBg",
    "setAttribute",
    "9kzs9|o!so\x22}9\x20zvykn7~owz",
    "auto-topup-threshold",
    "trim",
    "h-full\x20",
    "border-gray-300",
    "auto-topup-toggle",
    "search",
    "<p\x20class=\x22text-[10px]\x20text-gray-400\x22>Item\x20",
    "Selesai",
    "<div\x20class=\x22px-4\x20-mt-10\x20relative\x20z-20\x22>",
    "kind",
    "translateX(20px)",
    "login-notif-toggle",
    "topup-balance-display",
    "<button\x20type=\x22button\x22\x20onclick=\x22selectTransferMethod(",
    "/index",
    "form",
    "!@#$%^&*",
    "warn",
    "Yakin\x20ingin\x20menghapus\x20akun?\x20Tindakan\x20ini\x20tidak\x20bisa\x20dibatalkan.",
    "</p>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20</div>\x0a\x20\x20",
    "detail",
    "9kzs9xy|~rzk$9rs}~y|$IkvvG~|\x20o",
    "close-topup-success",
    "amount",
    "getGuestOrderTokenForOrder",
    ":orderId/",
    "transfer-summary",
    "636288sGVeWT",
    "en-US",
    "PUT",
    "getElementsByName",
    "text-red-500",
    "User:\x20",
    "\x20KB",
    "9kzs9xy|~rzk$9~|kx}po|9rs}~y|$IkvvG~|\x20o",
    "https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}",
    "onload",
    "startsWith",
    "createdAt",
    "Reset\x20PIN",
    "Size:\x20",
    "<span\x20class=\x22text-[11px]\x20font-medium\x20text-gray-600\x22>",
    "username",
    "<div\x20class=\x22flex-1\x20text-center\x22>",
    "<div\x20class=\x22flex\x20items-center\x20justify-between\x20border-b\x20border-gray-50\x20py-2.5\x22>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex-1\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex\x20items-center\x20gap-2\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span\x20class=\x22font-medium\x20text-sm\x22>Rp\x20",
    "addr-label-kantor",
    "Perangkat\x20tidak\x20dikenal",
    "</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<img\x20src=\x22https://img.icons8.com/?size=100&id=QEjCtdXzfP6B&format=png&color=A3A3A3\x22\x20\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20class=\x22w-3\x20h-3\x20ml-1\x20arrow-icon\x20transition-transform\x20duration-300\x22\x20\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20alt=\x22chevron\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<p\x20class=\x22text-[11px]\x20text-gray-500\x20leading-snug\x20line-clamp-2\x20transition-all\x20duration-300\x20text-msg\x22>",
    "\x27).then(function(){alert(\x27Nomor\x20resi\x20disalin\x27)})\x22\x20class=\x22text-[#DF414F]\x20font-semibold\x22>Salin</button>",
    "northpayHistory",
    "last_login_ua",
    "POST",
    "spa-northpay-form-section",
    "transfer-methods-bank",
    "April",
    "count",
    "long",
    "scale-90",
    "mobile-username-value",
    "</h4>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex\x20items-center\x20ml-2\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span\x20class=\x22text-[9px]\x20text-gray-400\x20whitespace-nowrap\x22>",
    "getItem",
    "road",
    "user-phone",
    "Amount:\x20Rp\x20",
    "Transfer\x20section\x20load\x20error:",
    "Toko\x20Northpers",
    "toLocaleDateString",
    "Safari",
    "geolocation",
    "Simpan",
    "northpay-history-topup-wrap",
    "push",
    "</p></div>",
    "text-[#DF414F]\x20font-semibold",
    "renderOrderCards",
    "seller-status-wrapper",
    "Lupa\x20PIN",
    "Perangkatmu\x20tidak\x20mendukung\x20GPS.\x20Aktifkan\x20lokasi\x20perangkat\x20dan\x20coba\x20lagi.",
    "northpayTransfer",
    "border-red-500",
    "ratingUkuran",
    "northpay-enable-toggle",
    "9kzs9xy|~rzk$9lkvkxmo",
    "btn-transfer",
    "revokeObjectURL",
    "chatstorage-clear-btn",
    "ai-name",
    "contains",
    "reviewCodes",
    "2-digit",
    "floor",
    "<div\x20style=\x22background:#16a34a;border:2px\x20solid\x20#fff;border-radius:50%;width:18px;height:18px;box-shadow:0\x201px\x204px\x20rgba(223,65,79,.3)\x22></div>",
    "Januari",
    "STORAGE_KEYS",
    "maxLength",
    "<span\x20class=\x22text-[11px]\x20text-gray-500\x22>Share</span></button>",
    "bytes",
    "line-clamp-none",
    "Berikan\x20rating\x20Bahan,\x20Ukuran,\x20dan\x20Warna\x20dulu",
    "origin",
    "</p>\x0a\x20\x20\x20\x20\x20\x20",
    ".topup-nominal-btn",
    "Pengaturan\x20Akun\x20-\x20Northpers",
    "<h3\x20class=\x22text-sm\x20font-bold\x20text-gray-900\x22>Lacak\x20Pengiriman</h3>",
    "<div\x20class=\x22relative\x20w-16\x20h-16\x20border\x20border-gray-200\x20overflow-hidden\x22>",
    "orders-list",
    "reload",
    "translateX(0)",
    "update-pass-btn",
    "spa-password-section",
    "#f3f4f6",
    "SEND\x20OTP",
    "<img\x20src=\x22https://img.icons8.com/?size=100&id=59773&format=png&color=DF414F\x22\x20class=\x22w-6\x20h-6\x22\x20/>",
    ">Makanan\x20favorit\x20Anda?</option>\x0a\x20\x20\x20\x20\x20\x20\x20\x20</select>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22mb-6\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<label\x20class=\x22text-xs\x20font-medium\x20text-gray-700\x20mb-1\x20block\x22>JAWABAN</label>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<input\x20type=\x22text\x22\x20id=\x22security-answer-set\x22\x20\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20class=\x22w-full\x20px-4\x20py-2\x20border\x20border-gray-200\x20focus:border-[#DF414F]\x20focus:outline-none\x20text-sm\x22\x20\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20placeholder=\x22Jawaban\x20Anda\x22\x20required>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20<button\x20onclick=\x22saveSecurityQuestion()\x22\x20class=\x22w-full\x20py-2\x20bg-[#DF414F]\x20text-white\x20font-medium\x20text-sm\x20hover:bg-[#c73441]\x20transition\x22>SIMPAN</button>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22text-center\x20mt-3\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<button\x20onclick=\x22switchAccountTab(\x27northpaySettings\x27)\x22\x20class=\x22text-xs\x20text-[#DF414F]\x20hover:text-[#c73441]\x22>Batal</button>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20</div>\x0a\x20\x20",
    "lastViewedNotifId",
    "PIN\x20baru\x20harus\x206\x20digit\x20angka",
    "accountInfo",
    "Ambang\x20batas\x20minimal\x205.000\x20dan\x20kurang\x20dari\x20jumlah\x20topup",
    "cssText",
    "user-joined",
    "Invoice\x20text\x20copied",
    "9kzs9xy~spsmk~syx}9vk~o}~",
    "opacity-50",
    "\x0a\x20\x20\x20\x20<div\x20class=\x22bg-white\x20border\x20border-gray-200\x20p-5\x20md:p-6\x22>\x0a\x20\x20\x20\x20\x20\x20<p\x20class=\x22text-xs\x20text-gray-500\x20mb-5\x22>Digunakan\x20untuk\x20reset\x20PIN\x20jika\x20lupa</p>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22mb-4\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<label\x20class=\x22text-xs\x20font-medium\x20text-gray-700\x20mb-1\x20block\x22>PERTANYAAN</label>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<select\x20id=\x22security-question\x22\x20class=\x22w-full\x20px-4\x20py-2\x20border\x20border-gray-200\x20focus:border-[#DF414F]\x20focus:outline-none\x20text-sm\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<option\x20value=\x22\x22>Pilih\x20pertanyaan</option>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<option\x20value=\x22Nama\x20ibu\x20kandung?\x22\x20",
    "<div\x20class=\x22pt-1\x22>",
    "confirm",
    "PIN\x20saat\x20ini\x20wajib\x20diisi",
    "slice",
    "spa-northpay-topup-section",
    "sidebar-menu-password",
    "spa-notif-section",
    "addr-kodepos",
    "API\x20server\x20offline/Error\x20fetching\x20data.\x20Activating\x20localized\x20fallback.",
    "mobile-username",
    "balance",
    "getAttribute",
    "Senin",
    "Pilih\x20nominal\x20Rp\x2010.000\x20-\x20Rp\x20500.000",
    "selected",
    "Makanan\x20favorit\x20Anda?",
    "text-northline-orange",
    "transfer-amount-hint",
    "ios-modal-box",
    "share",
    "tracking-map-container",
    "bg-[#DF414F]",
    "<div\x20class=\x22absolute\x20top-0\x20right-0\x20w-40\x20h-40\x20bg-white/10\x20rounded-full\x20-translate-y-16\x20translate-x-10\x22></div>",
    "Fitur\x20tidak\x20tersedia",
    "summary-nominal",
    "/penilaian/",
    "</p>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span\x20class=\x22text-[10px]\x20bg-green-100\x20text-green-700\x20px-2\x20py-0.5\x20font-medium\x20shrink-0\x20mt-1\x22>Perangkat\x20ini</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22px-5\x20py-4\x20border-t\x20border-gray-100\x20text-center\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<button\x20onclick=\x22switchAccountTab(\x27settings\x27)\x22\x20class=\x22px-6\x20py-2\x20bg-[#DF414F]\x20text-white\x20font-medium\x20text-sm\x20hover:bg-[#c73441]\x20transition\x22>Tutup</button>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20</div>\x0a\x20\x20",
    "logo",
    "<button\x20onclick=\x22confirmOrderReceipt(\x27",
    "createObjectURL",
    "Kamis",
    ".text-msg",
    "<div\x20class=\x22px-3\x20py-2\x20border-t\x20border-gray-100\x20flex\x20items-center\x20justify-between\x20gap-3\x22\x20data-qris-warning\x20data-qris-order=\x22",
    "sidebar-menu-notif",
    "<div\x20class=\x22text-center\x20text-gray-400\x20text-[11px]\x20py-4\x22>Tidak\x20ada\x20e-wallet</div>",
    "Pesanan\x20Saya\x20-\x20Northpers",
    "new-password",
    "Ubah\x20Pertanyaan\x20Keamanan",
    "bg-white\x20w-[90%]\x20max-w-[420px]\x20max-h-[80vh]\x20overflow-y-auto\x20p-6",
    "Fitur\x20hapus\x20akun\x20dalam\x20pengembangan",
    "tracking_courier",
    "0.5",
    "width:44px;height:50px;text-align:center;font-size:20px;font-weight:700;border:1.5px\x20solid\x20#e5e7eb;outline:none;",
    "Selasa",
    "created_at",
    "thumbs",
    "<textarea\x20id=\x22spa-review-text\x22\x20rows=\x223\x22\x20class=\x22w-full\x20border\x20border-gray-200\x20p-2\x20text-[12px]\x20outline-none\x20focus:border-[#DF414F]\x20resize-none\x22\x20placeholder=\x22Tulis\x20pengalamanmu\x20dengan\x20produk\x20ini...\x22></textarea>",
    "min_amount",
    "9kzs9xy|~rzk$9}o~~sxq}9~yqqvo",
    "SAVING...",
    "<div\x20class=\x22flex\x20flex-row\x20gap-1\x20items-center\x22\x20style=\x22font-size:10px;color:#9ca3af;margin-top:1px\x22><img\x20src=\x22https://img.icons8.com/?size=100&id=13800&format=png&color=9CA3AF\x22\x20class=\x22w-3\x20h-3\x22\x22>",
    "\x22\x20loading=\x22lazy\x22\x20onerror=\x22this.src=\x27https://img.icons8.com/?size=100&id=",
    "Perangkat\x20Terdaftar",
    "9kzs9xy|~rzk$9}o~~sxq}9}om\x20|s~$7{\x20o}~syx",
    "clipboard",
    "orderId",
    "split",
    "transfer-balance-display",
    "Gagal\x20mengupdate\x20profile!,\x20Server\x20sedang\x20sibuk",
    "button[type=\x22submit\x22]",
    "transfer-method-fee",
    "address-card-empty",
    "9kzs9k\x20~r9vyqy\x20~",
    "max_amount",
    "5000000",
    "9kzs9xy|~rzk$9}o~~sxq}9k\x20~y7~yz\x20z",
    "id-ID",
    "flex",
    "<div\x20class=\x22flex\x20items-center\x20gap-1\x22><span\x20class=\x22font-medium\x20text-gray-600\x20w-20\x22>Kurir:</span><span>",
    "Hapus\x20semua\x20riwayat\x20chat\x20Anda?\x20Tindakan\x20ini\x20tidak\x20dibatalkan.",
    "<div\x20class=\x22w-16\x20h-16\x20bg-gray-50\x20border\x20border-gray-200\x20overflow-hidden\x20shrink-0\x22>",
    "selesai",
    "9kzs9xy|~rzk$9}o~~sxq}",
    "<div\x20class=\x22flex-1\x20min-w-0\x20gap-2\x22>",
    "#6b7280",
    "setItem",
    "addr-detail",
    "tab",
    "Sign\x20Up",
    "addr-card-phone",
    "\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22py-16\x20px-5\x20text-center\x20flex\x20flex-col\x20items-center\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<img\x20src=\x22https://img.icons8.com/?size=100&id=11668&format=png&color=E5E7EB\x22\x20class=\x22w-16\x20h-16\x20mb-4\x22\x20alt=\x22no-notif\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<p\x20class=\x22text-xs\x20text-gray-400\x22>No\x20notifications\x20yet</p>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20",
    "3159JpEOnK",
    "<div\x20class=\x22flex\x20gap-3\x20px-3\x20py-3\x22>",
    "sidebar-menu-northpay",
    "body",
    "Biometrik\x20diaktifkan",
    "<div\x20class=\x22col-span-2\x20text-center\x20text-gray-400\x20text-[11px]\x20py-4\x22>Tidak\x20ada\x20bank</div>",
    "\x27)\x22\x20class=\x22shrink-0\x20text-[11px]\x20font-semibold\x20bg-[#DF414F]\x20text-white\x20px-4\x20py-1.5\x22>Beri\x20Ulasan</button>",
    "width",
    "Dikirim",
    "Kirim\x20Ulasan",
    "Pesanan\x20Dibuat",
    "Android",
    "Log\x20Out",
    "modal-overlay",
    "total_price",
    "longitude",
    "productName",
    "focus",
    "county",
    "/public/icons/default.png",
    "<div><p\x20class=\x22text-[12px]\x20text-gray-400\x22>TOP-UP\x20ID</p><h2\x20class=\x22text-[14px]\x20font-bold\x20text-gray-800\x20mt-1\x22>",
    "&copy;\x20Google\x20Maps",
    "last_login_at",
    "<button\x20id=\x22close-topup-success\x22\x20class=\x22w-full\x20h-[35px]\x20bg-[#DF414F]\x20hover:bg-[#df414ede]\x20text-white\x20text-[12px]\x20font-semibold\x20transition\x22>Kembali</button></div>",
    "avatar-input",
    "northpay-summary",
    "</p>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20",
    "\x20-\x20Northpers",
    "<div\x20class=\x22text-center\x20text-gray-400\x20text-xs\x20py-12\x22>Gagal\x20memuat\x20pesanan</div>",
    "data:image",
    "DOMContentLoaded",
    "<div\x20class=\x22border\x20border-gray-100\x20divide-y\x20divide-gray-50\x22>",
    "<div\x20class=\x22bg-gradient-to-b\x20from-gray-200\x20to-gray-50\x20px-6\x20pt-10\x20pb-16\x20relative\x20overflow-hidden\x22>",
    "spa-rating-bahan",
    "settings-email",
    "SAVE\x20ADDRESS",
    "mobile-phone-value",
    "village",
    "Failed\x20to\x20update\x20password.",
    "cancelled",
    "textContent",
    "new-pin",
    "data-idx",
    "false",
    "<span\x20class=\x22text-[10px]\x20leading-tight\x20text-gray-400\x20block\x20max-w-[180px]\x22>Bagikan\x20pengalamanmu\x20untuk\x20membantu\x20pembeli\x20lainnya.</span>",
    "Profile\x20Details\x20-\x20Northpers",
    "Atur\x20PIN\x20NorthPay\x20terlebih\x20dahulu\x20di\x20Pengaturan",
    "border-none",
    "user-username",
    "9kzs9xy|~rzk$9~|kx}po|9rs}~y|$",
    "dikirim",
    "Yakin\x20ingin\x20menonaktifkan\x20NorthPay?\x20Fitur\x20pembayaran\x20NorthPay\x20akan\x20dinonaktifkan\x20sementara.\x20Saldo\x20Anda\x20tetap\x20tersimpan.",
    "https://img.icons8.com/?size=100&id=t5k8wbKOBK1J&format=png&color=DF414F",
    "<img\x20src=\x22https://img.icons8.com/?size=100&id=12374&format=png&color=DF414F\x22\x20class=\x22w-6\x20h-6\x22\x20/>",
    "<img\x20src=\x22https://img.icons8.com/?size=100&id=7880&format=png&color=DF414F\x22\x20class=\x22w-3.5\x20h-3.5\x22>",
    "Anda\x20memiliki\x20notifikasi\x20baru",
    "filter",
    "value",
    "<h3\x20class=\x22text-[13px]\x20font-semibold\x20text-gray-700\x20mb-3\x22>Bagikan\x20Invoice</h3>",
    "catch",
    "Linux",
    "sidebar-menu-orders",
    "<div\x20class=\x22px-3\x20py-2\x20border-t\x20border-gray-100\x20flex\x20justify-end\x22>",
    "transfer-summary-method",
    "9kzs9k\x20~r9\x20zvykn7k!k~k|",
    "appendChild",
    "invoice-topup-",
    "tracking_number",
    "prevUrl",
    "spa-northpay-settings-section",
    "Chrome",
    "fromCharCode",
    "GLOBAL",
    "set",
    "9kzs9k\x20~r9~|kmusxq9",
    "data:",
    "</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<img\x20src=\x22https://img.icons8.com/?size=100&id=QEjCtdXzfP6B&format=png&color=A3A3A3\x22\x20class=\x22w-3\x20h-3\x20ml-1\x20arrow-icon\x20transition-transform\x20duration-300\x22\x20alt=\x22chevron\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<p\x20class=\x22text-[11px]\x20text-gray-500\x20leading-snug\x20line-clamp-2\x20transition-all\x20duration-300\x20text-msg\x22>",
    "orders",
    "spa-profile-section",
    "key",
    "stringify",
    "then",
    "removeItem",
    "innerHTML",
    "coords",
    "PIN\x20tidak\x20boleh\x20berurutan",
    "?overview=full&geometries=geojson",
    "transfer-list-full",
    "code",
    "notif-toggle",
    "Yakin\x20ingin\x20keluar\x20dari\x20semua\x20perangkat?\x20Anda\x20perlu\x20login\x20ulang.",
    "text-amber-400",
    "parentElement",
    "settings-name",
    "\x22\x20class=\x22w-full\x20h-full\x20object-cover\x22>",
    "error",
    "charCodeAt",
    "</label>",
    "<div\x20class=\x22flex\x20items-center\x20gap-2\x20mt-2\x20text-[10px]\x22>",
    "Simpan\x20Perubahan",
    "September",
    "topup",
    "description",
    "pad",
    "Terjadi\x20kesalahan",
    "address-card-content",
    "settings",
    "notif-dot",
    "join",
    "Berhasil",
    "summary-total",
    "Rp\x20",
    "transfer-amount",
    "transfer-methods-ewallet",
    ".order-filter",
    "span",
    ">Kota\x20kelahiran\x20Anda?</option>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<option\x20value=\x22Nama\x20sekolah\x20dasar\x20Anda?\x22\x20",
    "Agustus",
    "</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span\x20class=\x22text-[10px]\x20text-gray-400\x22>",
    "<div\x20class=\x22text-[10px]\x20text-gray-500\x20leading-relaxed\x22>",
    "text-gray-300",
    "OrderManager",
    "create",
    "processing",
    "submit",
    "history",
    "Izin\x20lokasi\x20ditolak.\x20Aktifkan\x20lokasi\x20di\x20pengaturan\x20browser/HP,\x20lalu\x20coba\x20lagi.",
    "prevTitle",
    "security-q-status",
    "\x22\x20class=\x22w-full\x20h-full\x20object-cover\x22\x20onerror=\x22this.src=\x27/public/icons/default.png\x27\x22>",
    "addr-header-form-mobile",
    "dest",
    "#DF414F",
    "-translate-y-10",
    "border-transparent",
    "tileLayer",
    "9kzs9k\x20~r9}oxn7y~z7py|7zk}}\x22y|n",
    "Ukuran\x20file\x20maksimal\x201\x20MB",
    "addr-kota",
    "opacity-100",
    "address",
    "ratings",
    "kantor",
    "addr-label-rumah",
    "<span\x20class=\x22text-[#DF414F]\x20text-[10px]\x20ml-auto\x22>Lacak\x20di\x20Peta</span>",
    "type",
    "Konfirmasi\x20Transfer",
    "<div><p\x20class=\x22text-[12px]\x20text-gray-400\x22>Invoice</p><h3\x20class=\x22text-[13px]\x20font-semibold\x20text-gray-800\x20mt-1\x22>",
    "CSRF\x20fetch\x20error:",
    "spa-rating-warna",
    "last_login_ip",
    "setLatLng",
    "rawId",
    "biometricEnabled",
    "/AppNorthAuth",
    "Change\x20Password\x20-\x20Northpers",
    "src",
    "className",
    "transfer-account-name",
    "password",
    "northpay-history-list",
    "password-form",
    "northpay-last-update",
    "text-gray-400",
    "<button\x20onclick=\x22reviewSpaState.currentIndex--;renderReviewSpa()\x22\x20class=\x22text-[11px]\x20font-semibold\x20border\x20border-gray-200\x20text-gray-600\x20px-4\x20py-2\x22>Sebelumnya</button>",
    "enabled",
    "\x20a.n.\x20",
    "files",
    "\x27)\x22\x20class=\x22text-[11px]\x20font-semibold\x20bg-[#DF414F]\x20text-white\x20px-4\x20py-1.5\x20whitespace-nowrap\x22>Bayar\x20Sekarang</button>",
    "spa-northpay-transfer-section",
    "font-black",
    "address-add-footer",
    "is_global",
    "Minggu",
    ".png",
    "Top\x20Up\x20Sekarang",
    "</h4>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex\x20items-center\x20ml-2\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span\x20class=\x22text-[9px]\x20text-gray-400\x20whitespace-nowrap\x22>",
    "Reverse\x20geocode\x20gagal:",
    "star",
    "Riwayat\x20NorthPay\x20-\x20Northpers",
    "abcdefghijklmnopqrstuvwxyz",
    "Northpers",
    "ewallet",
    "lihat-semua-notif-btn",
    "<div\x20id=\x22tracking-timeline\x22></div>",
    "result",
    "fitBounds",
    "credentials",
    "<div>",
    "<span\x20class=\x22text-[11px]\x20text-gray-500\x22>Copy</span></button>",
    "Cache\x20lokal\x20berhasil\x20dibersihkan!",
    "Saldo\x20terupdate\x20pada\x20",
    "pendingUploads",
    "productId",
    "toBlob",
    "Pilih\x20metode\x20transfer\x20terlebih\x20dahulu",
    "submitting",
    "<div\x20class=\x22flex\x20gap-3\x22\x20style=\x22position:relative;padding-bottom:16px\x22>",
    "Jumlah\x20auto\x20topup\x2010.000\x20-\x20500.000",
    "routes",
    "9kzs9xy|~rzk$9~|kx}po|",
    "img",
    "transfer-summary-total",
    "pending",
    "addTo",
    "<img\x20src=\x22",
    "SAVED",
    "addr-kecamatan",
    "<div\x20class=\x22flex\x20items-center\x20justify-between\x22><span\x20class=\x22text-[13px]\x20text-gray-500\x22>Tanggal</span><span\x20class=\x22text-[13px]\x20font-medium\x20text-gray-700\x22>",
    "toString",
    "\x20WIB</div>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20<span\x20class=\x22text-xs\x20font-medium\x20",
    "translate-y-0",
    "city",
    "</div></div>",
    "transfer-summary-fee",
    "clearChatStorage",
    "off",
    "has",
    "autoTopupAmount",
    "<span\x20class=\x22text-[10px]\x20font-semibold\x20border\x20px-2\x20py-0.5\x20",
    "Terima\x20kasih!\x20Ulasan\x20berhasil\x20dikirim",
    "<span\x20class=\x22text-gray-500\x22>Kurir:\x20<b\x20class=\x22text-gray-800\x22>",
    "<br><span\x20style=\x22font-size:11px;color:#6b7280\x22>",
    "<span\x20class=\x22text-lg\x20leading-none\x22>+</span><span\x20class=\x22text-[8px]\x22>Foto</span>",
    "Storage\x20Chat-\x20Northpers",
    "relative",
    "addr-provinsi",
    "sidebar-menu",
    "provinsi",
    "hasSecurityQuestion",
    "col-span-2",
    "OTP\x20berhasil\x20dikirim\x20ke\x20WhatsApp\x20kamu!",
    "Juni",
    "notif",
    "Gagal\x20menghubungi\x20server",
    "\x20perangkat",
    "File\x20too\x20large!\x20Max\x20size\x20is\x201\x20MB.",
    "disabled",
    "userAgent",
    "Pilih\x20pertanyaan\x20keamanan",
    "<div\x20class=\x22bg-gray-50\x20text-gray-500\x20px-3\x20py-1\x20text-[11px]\x20font-semibold\x22>SUCCESS</div>",
    "size",
    "quantity",
    "Rabu",
    "northpayTopup",
    "<div\x20class=\x22flex\x20items-center\x20gap-3\x20px-4\x20py-2\x20bg-gray-50/60\x20text-[10px]\x20text-gray-600\x22>",
    "<div\x20style=\x22font-size:12px;font-weight:700;color:",
    "getFullYear",
    "</span></div>",
    "Transfer",
    "_currentUser",
    "User",
    "toggle",
    "Gagal\x20konfirmasi",
    "Pastikan\x20detail\x20alamat\x20sudah\x20benar\x20dan\x20lengkap\x20(jalan,\x20nomor\x20rumah,\x20RT/RW)\x20untuk\x20membantu\x20kelancaran\x20pengiriman.",
    "<div\x20class=\x22px-4\x20py-4\x20border-t\x20border-gray-100\x22>",
    "</b></div>",
    "style",
    "productImage",
    "rotate(180deg)",
    "keydown",
    "border-gray-200\x20hover:border-[#DF414F]\x20hover:bg-[#DF414F]/5",
    "map",
    "forEach",
    "PIN\x20salah",
    "save-address-btn",
    "security-answer-set",
    "test",
    "chosen_color",
    "inputMode",
    "postcode",
    "addr-card-address",
    "</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22text-[10px]\x20text-gray-400\x20mt-0.5\x22>",
    "verifyNorthpayPin",
    "9kzs9|o!so\x22}9y|no|}9Dy|no|Sn9|o!so\x22klvo",
    "<div\x20class=\x22fixed\x20inset-0\x20z-[9999]\x20bg-black/60\x22\x20onclick=\x22if(event.target===this)closeReviewSpa()\x22>",
    "display",
    "settings-avatar",
    "addr-header-list-desktop",
    "Memverifikasi...",
    "lng",
    "Isi\x20dulu\x20current\x20password,\x20new\x20password,\x20dan\x20confirm\x20password\x20sebelum\x20request\x20OTP.",
    "spa-chat-storage-section",
    "<div\x20class=\x22flex\x20items-center\x20justify-between\x22>",
    "searchParams",
    "estimated_arrival",
    "width:100%;max-width:400px;background:#fff;",
    "Pertanyaan\x20keamanan\x20belum\x20diatur.\x20Hubungi\x20admin.",
    "method_name",
    "</span>\x0a\x20\x20\x20\x20\x20\x20<span\x20class=\x22text-[9px]\x20text-gray-400\x22>Rp\x20",
    "hidden",
    "Nominal\x20harus\x20Rp\x20",
    "9kzs9xy|~rzk$9}o~~sxq}9zsx",
    "background:#DF414F;box-shadow:0\x200\x200\x204px\x20rgba(223,65,79,.18)",
    "Guest\x20User",
    "Lokasi\x20tidak\x20tersedia.\x20Pastikan\x20GPS\x20perangkat\x20aktif,\x20lalu\x20coba\x20lagi.",
    "#1a1a2e",
    "chosenColor",
    "<span\x20class=\x22font-medium\x20text-gray-800\x22>",
    "dark_mode_enabled",
    "chatstorage-count",
    "Jawaban\x20keamanan\x20wajib\x20diisi",
    "platform",
    "Berikan\x20rating\x20pengiriman\x20dulu",
    "</div>",
    "Konfirmasi\x20PIN\x20tidak\x20cocok",
    "encode",
    "account-tooltip",
    "spa-northpay-history-section",
    "9kzs9\x20}o|9z|ypsvo9\x20znk~o",
    "<div\x20class=\x22flex\x20items-center\x20justify-between\x20px-3\x20py-2\x20border-b\x20border-gray-100\x22>",
    "position:fixed;inset:0;z-index:90;background:#f3f4f6;display:flex;flex-direction:column;",
    "events",
    "shippedAt",
    "Error\x20Updating\x20Profile:",
    "\x20|\x20",
    "confirm-password",
    "Backspace",
    "System\x20error.\x20Please\x20try\x20again.",
    "Gagal\x20mengupdate\x20profile,\x20Server\x20sedang\x20sibuk",
    "sidebar-avatar",
    "</p>",
    "<b>",
    "createElement",
    "removeAttribute",
    "<div\x20class=\x22w-16\x20h-16\x20bg-gray-50\x20border\x20border-gray-100\x20flex\x20items-center\x20justify-center\x20shrink-0\x20overflow-hidden\x22>",
    "chatstorage-bar",
    "padStart",
    "<div\x20class=\x22col-span-2\x20text-center\x20text-gray-400\x20text-[11px]\x20py-4\x22>Tidak\x20ada\x20e-wallet</div>",
    "methods",
    "https://img.icons8.com/?size=100&id=33264&format=png&color=",
    "<div\x20style=\x22flex:1;min-width:0\x22>",
    "limitBytes",
    "grid-cols-2",
    "font-semibold",
    ")\x22\x20",
    "Sesi\x20berakhir,\x20silakan\x20refresh\x20dan\x20login\x20ulang",
    "bg-[#DF414F]/70",
    "getCurrentPosition",
    "suburb",
    "chatStorage",
    "topup-custom-amount",
    ")\x22\x20class=\x22w-full\x20py-2\x20bg-[#DF414F]\x20text-white\x20font-medium\x20text-sm\x20hover:bg-[#c73441]\x20transition\x22>SIMPAN</button>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22text-center\x20mt-3\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<button\x20onclick=\x22switchAccountTab(\x27northpaySettings\x27)\x22\x20class=\x22text-xs\x20text-[#DF414F]\x20hover:text-[#c73441]\x22>Batal</button>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20</div>\x0a\x20\x20",
    "clear",
    "getElementById",
    "true",
    "Penilaian\x20Produk\x20-\x20Northpers\x20Indonesia",
    "Gagal\x20mengirim\x20permintaan",
    "classList",
    "invalidateSize",
    "addr-card-name",
    "-6.4194",
    "btn-use-location-text",
    "quarter",
    "CSRF",
    "Windows",
    "Isi\x20nama\x20pemilik\x20akun\x20dengan\x20benar",
    "<div\x20id=\x22tracking-map-container\x22\x20style=\x22height:300px\x22></div>",
    "9kzs9|o!so\x22}9}\x20lws~",
    "pathname",
    "Belum\x20diatur",
    "northpay",
    "transfer-pin-boxes",
    "delivery_status",
    "<img\x20src=\x22https://img.icons8.com/?size=100&id=82713&format=png&color=DF414F\x22\x20class=\x22w-6\x20h-6\x22\x20/>",
    "ai-avatar",
    "deliveryRating",
    "ai-email",
    "method_type",
    "length",
    "</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex\x20justify-between\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span\x20class=\x22text-gray-500\x22>Nama\x20Penerima</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span\x20class=\x22font-medium\x20text-gray-700\x20truncate\x20ml-3\x22>",
    "time",
    "match",
    "Gagal\x20mengirim\x20ulasan",
    "short",
    "auth-menu-btn",
    "Riwayat\x20chat\x20AI\x20berhasil\x20dihapus.",
    "chatstorage-bytes",
    "getMonth",
    "Alamat\x20Penerima",
    "mobile-auth-text",
    "message",
    "\x22></div>",
    "<button\x20class=\x22share-btn\x20flex\x20flex-col\x20items-center\x20gap-1\x22\x20data-platform=\x22download\x22>",
    "PERINGATAN:\x20Ini\x20akan\x20menghapus\x20PERMANEN\x20data\x20NorthPay\x20Anda\x20termasuk\x20saldo.\x20Tindakan\x20ini\x20TIDAK\x20DAPAT\x20DIBATALKAN.",
    ">Nama\x20ibu\x20kandung?</option>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<option\x20value=\x22Nama\x20hewan\x20peliharaan\x20pertama?\x22\x20",
    "profile",
    "<div\x20class=\x22text-[10px]\x20font-bold\x20text-gray-500\x20uppercase\x20mb-3\x22>Riwayat\x20Perjalanan</div>",
    "GUEST",
    "Warna",
    "getDate",
    "bindPopup",
    "Bahan",
    "Masukkan\x20PIN\x20untuk\x20konfirmasi\x20hapus\x20permanen:",
    "\x22\x20class=\x22transfer-method-btn\x20w-full\x20flex\x20items-center\x20gap-3\x20px-3\x20py-2.5\x20text-left\x20transition-all\x20",
    "trackingNumber",
    "Fitur\x20penyimpanan\x20belum\x20tersedia.",
    "dataset",
    "<div\x20class=\x22flex-1\x20overflow-y-auto\x20bg-gray-50\x22\x20id=\x22topup-success-page\x22>",
    "Maret",
    "invoiceNumber",
    "transfer-account-number",
    "text-[#DF414F]",
    "9kzs9xy|~rzk$9~|kx}po|9mkxmov",
    "<div\x20class=\x22text-right\x22><p\x20class=\x22text-[12px]\x20text-gray-400\x22>User</p><p\x20class=\x22text-[13px]\x20font-medium\x20text-gray-800\x20mt-1\x22>",
    "<div\x20class=\x22px-3\x20py-2.5\x20border-t\x20border-gray-100\x20flex\x20items-center\x20justify-between\x20gap-3\x22>",
    "dark-mode-toggle",
    "spa-settings-section",
    "<span\x20class=\x22text-gray-300\x22>|</span>",
    "images",
    "PIN\x20tidak\x20valid",
    "</div></div></div>",
    "9CA3AF",
    "Lokasi\x20ditemukan!\x20Cek\x20&\x20simpan",
    "transfer-method-id",
    "default.png",
    "Buat\x20PIN\x206\x20digit\x20untuk\x20verifikasi\x20pembayaran",
    "<button\x20onclick=\x22navigator.clipboard.writeText(\x27",
    "hasPin",
    "district",
    "/AppNorthAccount",
    "all",
    "text-black",
    "<span>Qty:\x20",
    "background:#fff;border:2px\x20solid\x20#DF414F",
    "<span\x20class=\x22text-gray-300\x22>\x20→\x20</span>",
    "current-password",
    "Gagal\x20konfirmasi\x20pesanan",
    "Failed\x20to\x20send\x20OTP.",
    "chosenSize",
    "modal-body",
    "</span>\x0a\x20\x20\x20\x20</div>",
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
    "grid",
    "center",
    "event",
    "Sudah\x20diatur",
    "Password\x20harus\x208-16\x20karakter\x20dan\x20mengandung\x20huruf\x20besar,\x20huruf\x20kecil,\x20angka,\x20dan\x20simbol.",
    "documentElement",
    "\x0a\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex\x20items-center\x20justify-center\x20gap-2\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22w-4\x20h-4\x20border-2\x20border-white/30\x20border-t-white\x20rounded-full\x20animate-spin\x22></div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span>UPDATING...</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20",
    "random",
    "Invoice\x20NorthPay",
    "<div\x20style=\x22width:100%;max-width:520px;background:#fff;border-radius:16px\x2016px\x200\x200;max-height:92vh;display:flex;flex-direction:column;overflow:hidden\x22\x20onclick=\x22event.stopPropagation()\x22>",
    "auto-topup-settings",
    "Terjadi\x20kesalahan,\x20coba\x20lagi",
    "\x22>★</button>",
    "255618htwtrM",
    "csrfToken",
    "undefined",
    "control",
    "<span\x20class=\x22text-[11px]\x20font-semibold\x20text-[#DF414F]\x22>Pesanan\x20yang\x20harus\x20dibayar</span>",
    "<div\x20style=\x22background:#2563eb;border:2px\x20solid\x20#fff;border-radius:50%;width:18px;height:18px;box-shadow:0\x201px\x204px\x20rgba(223,65,79,.3)\x22></div>",
    "limitMessages",
    "\x27).then(function(){closeTrackingMap();showIosModal(\x27Nomor\x20resi\x20disalin\x27)})\x22\x20class=\x22text-[#DF414F]\x20font-semibold\x22>Salin</button></span>",
    "<h3\x20class=\x22text-sm\x20font-bold\x20text-gray-900\x22>Beri\x20Penilaian</h3>",
    "followingCount",
    "<div\x20class=\x22p-4\x20bg-white\x20border-t\x20border-gray-200\x20shrink-0\x22>",
    "Kembali",
    "city_district",
    "clearChatHistory",
    "Utama",
    "success",
    "<button\x20onclick=\x22removeReviewPhoto(\x27",
    "ai-phone",
    "title",
    "handleLogout",
    "status",
    "https://img.icons8.com/?size=100&id=13941&format=png&color=",
    "9kzs9xy|~rzk$9}o~~sxq}9novo~o",
    "href",
    "Isi\x20nomor\x20rekening\x20/\x20e-wallet\x20dengan\x20benar",
    "<div\x20class=\x22px-3\x20py-3\x20border-b\x20border-gray-100\x20bg-gray-50/30\x22>",
    "<div\x20class=\x22flex\x20items-center\x20justify-between\x20border-b\x20border-gray-50\x20py-2.5\x22>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex-1\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex\x20items-center\x20gap-2\x20flex-wrap\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span\x20class=\x22font-medium\x20text-sm\x22>Rp\x20",
    "photoUrls",
    "Lihat\x20Semua",
    "bg-[#DF414F]/5",
    "\x20·\x20Qty:\x20",
    "Tidak\x20terdeteksi",
    "Invoice\x20copied!",
    "mobile-email-value",
    "sidebar-menu-",
    "email",
    "1496650Llqqac",
    "Fetch\x20Error:",
    "address-google-map",
    "<div\x20class=\x22text-center\x20text-gray-400\x20text-xs\x20py-12\x22>Loading...</div>",
    "9kzs9xy|~rzk$9~yz\x20z",
    "\x0a\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22w-8\x20h-8\x20rounded-full\x20bg-orange-100\x20flex\x20items-center\x20justify-center\x20shrink-0\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<img\x20src=\x22https://img.icons8.com/?size=100&id=11668&format=png&color=F97316\x22\x20class=\x22w-4\x20h-4\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex-1\x20overflow-hidden\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<h4\x20class=\x22text-[12px]\x20font-bold\x20text-gray-800\x22>",
    "border-gray-200\x20text-gray-600",
    "login_notif_enabled",
    "9kzs9xy|~rzk$9}o~~sxq}9zsx9py|qy~",
    "userName",
    "Nama\x20ibu\x20kandung?",
    "November",
    "Save\x20Changes",
    "border-[#DF414F]",
    "885732pBKeXA",
    "&format=png&color=737373\x27\x22>\x0a\x20\x20\x20\x20\x20\x20<span\x20class=\x22text-[11px]\x20font-semibold\x20text-gray-800\x20text-center\x20leading-tight\x22>",
    "<button\x20onclick=\x22cancelNorthpayTransfer(",
    "round",
    "autoTopupThreshold",
    "replaceState",
    "transfer-more-bank",
    "rumah",
    "hover:text-northline-black",
    "payment_status",
    "admin_fee",
    "Warna:\x20",
    "spa-address-section",
    "querySelectorAll",
    "Notifications\x20-\x20Northpers",
    "<div\x20class=\x22flex\x20items-center\x20gap-2\x20mb-2\x20cursor-pointer\x20select-none\x22\x20onclick=\x22openTrackingMap(\x27",
    "security-answer",
    "scrollIntoView",
    "\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<p\x20class=\x22text-[11px]\x20text-gray-400\x20mt-1\x22>Login\x20terakhir:\x20",
    "</h3></div>",
    "setSelectionRange",
    "&amp;",
    "product_name",
    "Biometrik\x20dinonaktifkan",
    "security-question",
    "<div\x20class=\x22flex\x20gap-3\x22>",
    "<div\x20class=\x22py-4\x20space-y-3\x22>",
    "spa-rating-ukuran",
    "transfer-pin-submit",
    "biometric-toggle",
    "innerText",
    "confirm-pin-reset",
    "hover:text-black",
    "Logged\x20out\x20successfully!",
    "transform",
    "divIcon",
    "\x22\x20onclick=\x22setSpaStar(this,",
    "addr-longitude",
    "polyline",
    "Menyimpan...",
    "writeText",
    "color",
    "\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22mb-4\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<label\x20class=\x22text-xs\x20font-medium\x20text-gray-700\x20mb-1\x20block\x22>PIN\x20BARU</label>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<input\x20type=\x22password\x22\x20id=\x22new-pin\x22\x20maxlength=\x226\x22\x20pattern=\x22[0-9]*\x22\x20inputmode=\x22numeric\x22\x20\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20class=\x22w-full\x20px-4\x20py-1\x20border\x20border-gray-200\x20text-center\x20text-lg\x20tracking-widest\x20focus:border-[#DF414F]\x20focus:outline-none\x22\x20\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20placeholder=\x22-\x20-\x20-\x20-\x20-\x20-\x22\x20required>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22mb-6\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<label\x20class=\x22text-xs\x20font-medium\x20text-gray-700\x20mb-1\x20block\x22>KONFIRMASI\x20PIN\x20BARU</label>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<input\x20type=\x22password\x22\x20id=\x22confirm-pin\x22\x20maxlength=\x226\x22\x20pattern=\x22[0-9]*\x22\x20inputmode=\x22numeric\x22\x20\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20class=\x22w-full\x20px-4\x20py-1\x20border\x20border-gray-200\x20text-center\x20text-lg\x20tracking-widest\x20focus:border-[#DF414F]\x20focus:outline-none\x22\x20\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20placeholder=\x22-\x20-\x20-\x20-\x20-\x20-\x22\x20required>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20<button\x20onclick=\x22savePin(",
    "<div\x20class=\x22min-w-0\x22>",
    "An\x20error\x20occurred.\x20Please\x20try\x20again\x20later.",
    "userData",
    "</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span\x20class=\x22text-[10px]\x20text-gray-400\x22>QRIS</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22text-[10px]\x20text-gray-400\x20mt-0.5\x22>",
    "<img\x20src=\x22https://img.icons8.com/?size=100&id=_rqXa4OX9M2n&format=png&color=000000\x22\x20class=\x22w-3.5\x20h-3.5\x22>",
    "9kzs9k\x20~r9\x20znk~o7knn|o}}",
    "order_id",
    "getChatStorageUsage",
    "Gagal\x20mendeteksi\x20lokasi.\x20Pastikan\x20GPS\x20aktif,\x20lalu\x20coba\x20lagi.",
    "seller-form-wrapper",
    "2484216TMtHHd",
    "toISOString",
    "getDay",
    "Informasi\x20Akun\x20-\x20Northpers",
    "northpay-form-title",
    "Gagal\x20memuat\x20tracking",
    "kodepos",
    "checked",
    "group-hover:text-black",
    "user",
    "onclick",
    "openSellerRegistration",
    "Password\x20updated\x20successfully!",
    "Mendeteksi\x20lokasi...",
    "auto-topup-amount",
    "log",
    "requestId",
    "coordinates",
    "dailyLimit",
    "lat",
    "Gagal\x20cek\x20global\x20notif:",
    "addEventListener",
    "Mer...",
    "SELLER_STATUS",
    "iOS",
    "overflow",
    "spa-delivery-rating",
    "Nama",
    "usage",
    "input",
    "user-avatar-preview",
    ",\x20this)\x22\x20data-method-id=\x22",
    "</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex\x20justify-between\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span\x20class=\x22text-gray-500\x22>Nomor\x20Akun</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span\x20class=\x22font-medium\x20text-gray-700\x22>",
    "dark-mode",
    "&lt;",
    "target",
    "transfer-summary-amount",
    "user-email",
    "abcdefghjkmnpqrstuvwxyz23456789",
    "Gagal\x20memuat\x20penyimpanan\x20chat.",
    "\x0a\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22text-[10px]\x20text-gray-400\x20mt-0.5\x22>",
    "nl_addr_label",
    "phone",
    "<img\x20src=\x22https://img.icons8.com/?size=100&id=oToQuGjJ0zA2&format=png&color=DF414F\x22\x20class=\x22w-12\x20h-12\x22\x20/>",
    "Foto\x20maksimal\x201MB",
    "Gagal\x20memuat\x20pengaturan:\x20",
    "New\x20passwords\x20do\x20not\x20match!",
    "house_number",
    "Limit\x20harian\x20100.000\x20-\x2050.000.000",
    "\x20dari\x20",
    "<br>",
    "tracking-map-root-holder",
    "location",
    "Hapus\x20semua\x20data\x20cache\x20lokal?\x20Data\x20login\x20tidak\x20akan\x20dihapus.",
    "Diproses",
    "user-fullname",
    "email@example.com",
    "order",
    "gap-2",
    "transferId",
    "class=\x22text-lg\x20leading-none\x20",
    "active",
    "PIN\x20tidak\x20boleh\x20sama\x20semua",
    "new-pin-reset",
    "NorthPay\x20-\x20Northpers",
    "\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex\x20gap-2.5\x20py-3\x20border-b\x20border-gray-50\x20hover:bg-gray-50/30\x20transition-colors\x20cursor-pointer\x22\x20onclick=\x22toggleText(this)\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22shrink-0\x20mt-0.5\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22w-7\x20h-7\x20rounded-full\x20bg-gray-50\x20flex\x20items-center\x20justify-center\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<img\x20src=\x22https://img.icons8.com/?size=100&id=11668&format=png&color=737373\x22\x20class=\x22w-4\x20h-4\x22\x20alt=\x22notif-icon\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex-1\x20min-w-0\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex\x20justify-between\x20items-start\x20mb-0.5\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<h4\x20class=\x22text-[12px]\x20font-bold\x20text-gray-800\x20truncate\x22>",
    "Nominal\x20transfer\x20minimal\x20Rp\x2010.000",
    "Confirm\x20password\x20tidak\x20sama.",
    "preventDefault",
    "review-spa-root",
    "smooth",
    "Lokasi\x20didapat,\x20isi\x20alamat\x20manual",
    "ios-warning-modal",
    "ring",
    "transfer-pin-overlay",
    "readAsDataURL",
    "#111827",
    "#e5e7eb",
    "toLowerCase",
    "estimatedArrival",
    "#e0e0e0",
    "GET",
    "current-pin",
    "NumberFormat",
    "done",
    "9kzs9k\x20~r9\x20znk~o7zk}}\x22y|n",
    "Top\x20Up\x20NorthPay\x20-\x20Northpers",
    "<div\x20class=\x22space-y-3\x20pt-2\x22>",
    "20144zgmpyt",
    "toLocaleTimeString",
    "click",
    "<button\x20class=\x22share-btn\x20flex\x20flex-col\x20items-center\x20gap-1\x22\x20data-platform=\x22copy\x22>",
    "borderColor",
    "&#039;",
    "user-birthdate",
    "name",
    "northpaySettings",
    "<button\x20onclick=\x22closeReviewSpa()\x22\x20class=\x22w-10\x20h-10\x20flex\x20items-center\x20justify-center\x20text-gray-500\x20active:bg-gray-100\x20rounded-full\x22><span\x20class=\x22text-xl\x22><img\x20src=\x22https://img.icons8.com/?size=100&id=7811&format=png&color=DF414F\x22\x20class=\x22w-6\x20h-6\x22\x20/></span></button>",
    "Invoice:\x20",
    "\x22\x20class=\x22w-9\x20h-9\x20object-contain\x20bg-gray-50\x20border\x20border-gray-100\x20p-1\x20shrink-0\x22\x20alt=\x22",
    "\x22style=\x22display:block;width:20px;height:20px;\x22\x20alt=\x22truk\x20pengiriman\x22></div>",
    "min",
    "NorthPay\x20Settings\x20-\x20Northpers",
    "url",
    "topup-success-overlay",
    "Masukkan\x20PIN\x20lama\x20dan\x20PIN\x20baru\x206\x20digit",
    "9kzs9xy|~rzk$9}o~~sxq}9nksv$7vsws~",
    "<div\x20class=\x22text-center\x20text-gray-400\x20text-xs\x20py-8\x22>Belum\x20ada\x20riwayat\x20transfer</div>",
    "ring-[#DF414F]",
    "</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex\x20justify-between\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span\x20class=\x22text-gray-500\x22>Total</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span\x20class=\x22font-bold\x20text-[#DF414F]\x22>Rp\x20",
    "addr-header-list-mobile",
    "<div\x20class=\x22py-4\x20border-b\x22>",
    "replace",
    "hamlet",
    "<div\x20class=\x22mt-2\x20space-y-1.5\x20text-[10px]\x20text-gray-500\x20bg-gray-50\x20p-2\x20rounded\x20border\x20border-gray-100\x22>",
    "Nama\x20sekolah\x20dasar\x20Anda?",
    "iPhone",
    "group",
    "Gagal\x20membatalkan\x20transfer",
    "<span\x20class=\x22",
    "Dibuat",
    "X-CSRF-Token",
    "Gagal\x20memuat\x20pengaturan",
    "<div\x20style=\x22background:white;border:2px\x20solid\x20#DF414F;border-radius:50px;width:30px;height:30px;display:flex;align-items:center;justify-content:center;padding:2px;\x22><img\x20src=\x22",
    "getMinutes",
    "backgroundColor",
    "<span>",
    "28qBdvIz",
    "northpay-balance-display",
    "email_notif_enabled",
    "nl_addr_primary",
    "<p\x20class=\x22text-[11px]\x20font-semibold\x20text-gray-800\x20mt-2\x22>Rp\x20",
    "getHours",
    "Gagal\x20mengupdate\x20profile",
    "select-image-btn",
    "\x22\x20class=\x22w-8\x20h-8\x20object-contain\x20bg-gray-50\x20border\x20border-gray-100\x20p-0.5\x22\x20alt=\x22",
    "Tutup",
    "add",
    "trackingCourier",
    "bank",
    "image/png",
    "<span\x20class=\x22text-[11px]\x20font-semibold\x20text-gray-800\x22>Northpers</span>",
    "Memproses...",
    "/public/seller/register",
    "<br><span\x20class=\x22text-gray-400\x22>Estimasi\x20tiba:\x20",
    "Nama\x20hewan\x20peliharaan\x20pertama?",
    "geometry",
    "<div\x20class=\x22flex\x20gap-2\x20flex-wrap\x22>",
    "<div\x20style=\x22height:100%;display:flex;align-items:center;justify-content:center;background:#f9fafb;color:#9ca3af;font-size:12px;padding:0\x2024px;text-align:center\x22>Belum\x20ada\x20titik\x20lokasi.\x20Admin\x20akan\x20menandai\x20titik\x20pengiriman\x20di\x20sini.</div>",
    "Gagal\x20verifikasi\x20PIN",
    "Masukkan\x20PIN\x206\x20digit",
    "append",
    "include",
    "Jumat",
    "neighbourhood",
    "\x0a\x20\x20\x20\x20<div\x20class=\x22border-b\x20border-gray-100\x20px-4\x20py-3\x22>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22text-[15px]\x20font-bold\x20text-gray-800\x22>Verifikasi\x20PIN\x20NorthPay</div>\x0a\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20<div\x20class=\x22p-5\x22>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22bg-gray-50\x20border\x20border-gray-100\x20p-3\x20mb-4\x20space-y-1.5\x20text-[13px]\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex\x20justify-between\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span\x20class=\x22text-gray-500\x22>Tujuan</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<span\x20class=\x22font-semibold\x20text-gray-800\x22>",
    "</b>",
    "/public/icons/",
    "spa-northpay-section",
    "format",
    "mobile-fullname-value",
    "autocomplete",
    "DateTimeFormat",
    "region",
    "9kzs9k\x20~r9xy~spsmk~syx}",
    "daily-limit-input",
    "shipped",
    "data",
    "gender",
    "northpayForm",
    "&quot;",
    "updateNavbarBadge",
    "<div\x20class=\x22flex\x20items-center\x20gap-1.5\x22>",
    "<span\x20class=\x22text-gray-400\x22>Status:</span>",
    "text-red-600",
    "<span\x20class=\x22flex\x20items-center\x20gap-1\x22>Resi:\x20<b\x20class=\x22text-[#DF414F]\x20tracking-wider\x22>",
    "bottomright",
    "querySelector",
    "DF414F",
    "avatar",
    "toFixed",
    "9kzs9xy|~rzk$9}o~~sxq}9zsx9!o|sp$",
    "Gunakan\x20Lokasi\x20Sekarang",
    "total",
    "9kzs9xy|~rzk$9}o~~sxq}9lsywo~|sm",
    "<button\x20id=\x22spa-submit-btn\x22\x20onclick=\x22submitReviewSpaItem()\x22\x20class=\x22text-[11px]\x20font-semibold\x20bg-[#DF414F]\x20text-white\x20px-6\x20py-2\x22>Kirim\x20Ulasan</button>",
    "</div>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20<img\x20src=\x22https://img.icons8.com/?size=100&id=357&format=png&color=DF414F\x22\x20class=\x22w-4\x20h-4\x20opacity-50\x22\x20alt=\x22chevron\x22\x20loading=\x22lazy\x22>\x0a\x20\x20\x20\x20</button>",
    "securityQuestion",
    "applyDarkModeToFixed",
    "notifications_enabled",
    "Guest",
    "mobile-auth-icon-wrapper",
    "<div\x20class=\x22bg-white\x20shadow-sm\x20p-5\x20border\x20border-gray-100\x22>",
    "WishlistManager",
    "Batalkan\x20transfer\x20ini?\x20Dana\x20akan\x20dikembalikan\x20ke\x20saldo\x20NorthPay.",
    "function",
    "9kzs9\x20}o|7y|no|}9",
    "currentIndex",
    "required",
    "<div\x20class=\x22flex-1\x20overflow-y-auto\x20p-2\x20space-y-4\x22>",
    "toUpperCase",
    "includes",
    "kecamatan",
    "json",
    "<div\x20style=\x22position:absolute;left:5px;top:14px;bottom:-2px;width:2px;background:#f3e0e2\x22></div>",
    "https://nominatim.openstreetmap.org/reverse?format=jsonv2&accept-language=id&addressdetails=1&lat=",
    "sidebar-username",
    "label",
    "\x0a\x20\x20\x20\x20<div\x20class=\x22bg-white\x20border\x20border-gray-200\x20p-5\x20md:p-6\x22>\x0a\x20\x20\x20\x20\x20\x20<p\x20class=\x22text-xs\x20text-gray-500\x20mb-5\x22>",
    "\x20MB",
    "addr-card-badge-empty",
    "<span\x20class=\x22shrink-0\x20text-[11px]\x20font-semibold\x20bg-gray-100\x20text-gray-400\x20px-4\x20py-1.5\x20cursor-not-allowed\x22>Selesai</span>",
    "items",
    "Profil\x20berhasil\x20diperbarui!",
    "9kzs9xy|~rzk$9rs}~y|$",
    "\x0a\x20\x20\x20\x20<div\x20class=\x22bg-white\x20border\x20border-gray-200\x20p-5\x20md:p-6\x22>\x0a\x20\x20\x20\x20\x20\x20<p\x20class=\x22text-xs\x20text-gray-500\x20mb-5\x22>Jawab\x20pertanyaan\x20keamanan\x20untuk\x20reset\x20PIN</p>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22mb-5\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<p\x20class=\x22text-xs\x20font-medium\x20text-gray-800\x20mb-2\x22>",
    "remove",
    "\x0a\x20\x20\x20\x20<div\x20class=\x22bg-white\x20border\x20border-gray-200\x22>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22px-5\x20py-4\x20border-b\x20border-gray-100\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<p\x20class=\x22text-xs\x20font-semibold\x20text-gray-400\x20uppercase\x20tracking-wider\x22>Perangkat\x20Terdaftar</p>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22divide-y\x20divide-gray-100\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22px-5\x20py-4\x20flex\x20items-start\x20gap-3\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22w-8\x20h-8\x20bg-[#DF414F]/10\x20rounded-lg\x20flex\x20items-center\x20justify-center\x20shrink-0\x20mt-0.5\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<img\x20src=\x22https://img.icons8.com/?size=100&id=ADyQCOfsd2iu&format=png&color=DF414F\x22\x20class=\x22w-4\x20h-4\x22\x20alt=\x22Device\x22\x20loading=\x22lazy\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<div\x20class=\x22min-w-0\x20flex-1\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<p\x20class=\x22text-xs\x20md:text-sm\x20font-medium\x20text-gray-800\x22>",
    "TOKEN",
    "<div\x20class=\x22text-[10px]\x20font-bold\x20text-gray-500\x20uppercase\x20mb-2\x22>Foto\x20Produk\x20<span\x20class=\x22text-gray-300\x22>(maks\x203)</span></div>",
    "numeric",
    "toLocaleString",
    "find",
    "<button\x20onclick=\x22closeTrackingMap()\x22\x20class=\x22w-8\x20h-8\x20flex\x20items-center\x20justify-center\x20text-gray-500\x20active:bg-gray-100\x20rounded-full\x22><img\x20src=\x22https://img.icons8.com/?size=100&id=355&format=png&color=DF414F\x22\x20class=\x22w-7\x20h-7\x22\x20/></button>",
    "<div\x20class=\x22flex\x20items-center\x20justify-between\x20pt-3\x20border-t\x22><span\x20class=\x22text-[14px]\x20font-semibold\x20text-gray-800\x22>Total</span><span\x20class=\x22text-[18px]\x20font-bold\x20text-gray-700\x22>Rp\x20",
    "Dibatalkan",
    "iPad",
    "<p\x20class=\x22text-black\x20text-[13px]\x22>Top-up\x20NorthPay\x20berhasil\x20dikonfirmasi</p>",
    "md:flex",
    "<p\x20class=\x22py-10\x20text-center\x20text-xs\x20text-red-500\x22>Failed\x20to\x20load.</p>",
    "rv-",
    "Oktober",
    "<button\x20onclick=\x22openReviewSpa(\x27",
    "text-gray-500",
    "0123456789",
    "Atur\x20Pertanyaan\x20Keamanan",
    ".arrow-icon",
    "data-active",
    "email-notif-toggle",
    "</p>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<input\x20type=\x22text\x22\x20id=\x22security-answer\x22\x20\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20class=\x22w-full\x20px-4\x20py-3\x20border\x20border-gray-200\x20focus:border-[#DF414F]\x20focus:outline-none\x20text-sm\x22\x20\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20placeholder=\x22Jawaban\x20Anda\x22\x20required>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22mb-4\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<label\x20class=\x22text-xs\x20font-medium\x20text-gray-700\x20mb-1\x20block\x22>PIN\x20BARU\x20(6\x20DIGIT)</label>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<input\x20type=\x22password\x22\x20id=\x22new-pin-reset\x22\x20maxlength=\x226\x22\x20pattern=\x22[0-9]*\x22\x20inputmode=\x22numeric\x22\x20\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20class=\x22w-full\x20px-4\x20py-3\x20border\x20border-gray-200\x20text-center\x20text-lg\x20tracking-widest\x20focus:border-[#DF414F]\x20focus:outline-none\x22\x20\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20placeholder=\x22-\x20-\x20-\x20-\x20-\x20-\x22\x20required>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22mb-6\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<label\x20class=\x22text-xs\x20font-medium\x20text-gray-700\x20mb-1\x20block\x22>KONFIRMASI\x20PIN\x20BARU</label>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<input\x20type=\x22password\x22\x20id=\x22confirm-pin-reset\x22\x20maxlength=\x226\x22\x20pattern=\x22[0-9]*\x22\x20inputmode=\x22numeric\x22\x20\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20class=\x22w-full\x20px-4\x20py-3\x20border\x20border-gray-200\x20text-center\x20text-lg\x20tracking-widest\x20focus:border-[#DF414F]\x20focus:outline-none\x22\x20\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20placeholder=\x22-\x20-\x20-\x20-\x20-\x20-\x22\x20required>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20<button\x20onclick=\x22resetPin()\x22\x20class=\x22w-full\x20py-3\x20bg-[#DF414F]\x20text-white\x20font-medium\x20text-sm\x20hover:bg-[#c73441]\x20transition\x22>RESET\x20PIN</button>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22text-center\x20mt-3\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<button\x20onclick=\x22switchAccountTab(\x27northpaySettings\x27)\x22\x20class=\x22text-xs\x20text-[#DF414F]\x20hover:text-[#c73441]\x22>Batal</button>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20</div>\x0a\x20\x20",
    "</p>\x0a\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20",
    "1361pqfRTo",
    "<div\x20class=\x22fixed\x20inset-0\x20bg-white\x20flex\x20flex-col\x20border\x20border-gray-200\x22>",
    ")\x22\x20class=\x22absolute\x20top-0\x20right-0\x20w-4\x20h-4\x20bg-black/60\x20text-white\x20text-[9px]\x20leading-none\x22>✕</button>",
    "reviewed",
    "<span\x20class=\x22text-gray-300\x22>|</span><span>Est.\x20",
    "Share\x20gagal",
    "chosen_size",
    "setView",
    "<p\x20class=\x22text-[10px]\x20text-gray-400\x20truncate\x22>",
    "<span>Kurir:\x20<b\x20class=\x22text-gray-800\x22>",
    "https://router.project-osrm.org/route/v1/driving/",
    "Buat\x20PIN\x20Baru",
    "marker",
    "birth_date",
    "</h2></div>",
    "tracking-timeline",
    "<div\x20class=\x22flex\x20items-center\x20justify-between\x20py-3\x20border-b\x20border-gray-200\x22>",
    "hover:bg-[#DF414F]/5",
    "CSRF_TOKEN",
    "text-green-600",
    "Pesanan\x20berhasil\x20dibuat",
    "fixed\x20top-4\x20left-1/2\x20-translate-x-1/2\x20z-[9999]\x20w-[90%]\x20md:w-[450px]\x20bg-white\x20border\x20border-gray-200\x20shadow-[0_4px_20px_rgba(223,65,79,0.1)]\x20rounded\x20px-4\x20py-3\x20flex\x20items-center\x20gap-3\x20transform\x20transition-all\x20duration-500\x20opacity-0\x20-translate-y-10",
    "address-card-view",
    "Gagal\x20menghapus\x20riwayat\x20chat.",
    "</b></span>",
    "send-otp-btn",
    "detail-error",
    "address-form-view",
    ".transfer-method-gridcol",
    "</span>",
    "cursor-not-allowed",
    "<div\x20class=\x22flex\x20items-center\x20justify-between\x20border-b\x20pb-3\x22>",
    "application/json",
    "</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20",
    "div",
    "<div\x20class=\x22py-16\x20text-center\x20flex\x20flex-col\x20items-center\x22>\x0a\x20\x20\x20\x20\x20\x20<img\x20src=\x22https://img.icons8.com/?size=100&id=11668&format=png&color=E5E7EB\x22\x20class=\x22w-16\x20h-16\x20mb-4\x22\x20alt=\x22no-notif\x22>\x0a\x20\x20\x20\x20\x20\x20<p\x20class=\x22text-xs\x20text-gray-400\x22>No\x20notifications\x20yet</p>\x0a\x20\x20\x20\x20</div>",
    "addr-latitude",
    "\x27)\x22>",
    "<div\x20class=\x22mt-4\x20bg-white\x20shadow-sm\x20p-4\x20border\x20border-gray-100\x22>",
    "northpay-history-transfer-wrap",
    "Download\x20gagal",
    "notif-list",
    "copy",
  ];
  _0x4788 = function () {
    return _0x2bf96c;
  };
  return _0x4788();
}
function updateTransferAmountState() {
  const _0xed9636 = _0x201e02,
    _0x568ca0 = selectedTransferAmount,
    _0x3ecdca = document[_0xed9636(0x33a)]("transfer-amount-box"),
    _0x137c5b = document[_0xed9636(0x33a)](_0xed9636(0x1a2)),
    _0x233f98 = document[_0xed9636(0x33a)]("btn-transfer"),
    _0x1188ae = !!_0x568ca0 && _0x568ca0 < 0x2710;
  if (_0x3ecdca)
    _0x3ecdca[_0xed9636(0x2e3)]["borderColor"] = _0x1188ae
      ? _0xed9636(0x266)
      : "";
  _0x137c5b &&
    ((_0x137c5b["style"][_0xed9636(0x3fb)] = _0x1188ae ? _0xed9636(0x266) : ""),
    (_0x137c5b[_0xed9636(0x20a)] = _0x1188ae
      ? "Nominal\x20minimal\x20Rp\x2010.000"
      : "Minimal\x20transfer\x20Rp\x2010.000"));
  if (_0x233f98) {
    const _0x1ba520 =
      !!_0x568ca0 && _0x568ca0 >= 0x2710 && !!selectedTransferMethod;
    (_0x233f98[_0xed9636(0x2cf)] = !_0x1ba520),
      (_0x233f98[_0xed9636(0x2e3)]["opacity"] = _0x1ba520
        ? "1"
        : _0xed9636(0x1ba));
  }
}
function updateTransferSummary() {
  const _0xee1f90 = _0x201e02,
    _0x5363b4 = document["getElementById"](_0xee1f90(0x558)),
    _0x2c6d58 = selectedTransferAmount;
  if (!selectedTransferMethod || !_0x2c6d58 || _0x2c6d58 < 0x1) {
    _0x5363b4["classList"][_0xee1f90(0x490)](_0xee1f90(0x304));
    return;
  }
  const _0x159a2f = parseInt(selectedTransferMethod[_0xee1f90(0x3dc)]) || 0x0;
  _0x5363b4[_0xee1f90(0x33e)][_0xee1f90(0x4df)](_0xee1f90(0x304)),
    (document[_0xee1f90(0x33a)](_0xee1f90(0x221))[_0xee1f90(0x20a)] =
      selectedTransferMethod["method_name"]),
    (document[_0xee1f90(0x33a)](_0xee1f90(0x42b))["textContent"] =
      _0xee1f90(0x251) + _0x2c6d58[_0xee1f90(0x4e4)]("id-ID")),
    (document[_0xee1f90(0x33a)](_0xee1f90(0x2b8))[_0xee1f90(0x20a)] =
      _0xee1f90(0x251) + _0x159a2f[_0xee1f90(0x4e4)](_0xee1f90(0x1d3))),
    (document[_0xee1f90(0x33a)](_0xee1f90(0x2ac))[_0xee1f90(0x20a)] =
      _0xee1f90(0x251) +
      (_0x2c6d58 + _0x159a2f)[_0xee1f90(0x4e4)](_0xee1f90(0x1d3)));
}
async function submitNorthpayTransfer() {
  const _0x1e9a23 = _0x201e02,
    _0x4fc2fb = document[_0x1e9a23(0x33a)](_0x1e9a23(0x380))["value"],
    _0x510126 = document[_0x1e9a23(0x33a)]("transfer-account-number")["value"][
      _0x1e9a23(0x53f)
    ](),
    _0x2c6539 = document[_0x1e9a23(0x33a)](_0x1e9a23(0x280))["value"][
      _0x1e9a23(0x53f)
    ]();
  if (!_0x4fc2fb) return showIosModal(_0x1e9a23(0x2a5));
  if (!_0x510126 || _0x510126[_0x1e9a23(0x353)] < 0x3)
    return showIosModal(_0x1e9a23(0x3b8));
  if (!_0x2c6539 || _0x2c6539[_0x1e9a23(0x353)] < 0x3)
    return showIosModal(_0x1e9a23(0x346));
  if (!selectedTransferAmount || selectedTransferAmount < 0x2710)
    return showIosModal(_0x1e9a23(0x449));
  const _0x3adda3 = transferMethods[_0x1e9a23(0x4e5)](
    (_0x562404) => _0x562404["id"] === parseInt(_0x4fc2fb),
  );
  if (
    _0x3adda3 &&
    (selectedTransferAmount < _0x3adda3[_0x1e9a23(0x1c0)] ||
      selectedTransferAmount > _0x3adda3[_0x1e9a23(0x1d0)])
  )
    return showIosModal(
      _0x1e9a23(0x305) +
        parseInt(_0x3adda3[_0x1e9a23(0x1c0)])[_0x1e9a23(0x4e4)]("id-ID") +
        "\x20-\x20Rp\x20" +
        parseInt(_0x3adda3[_0x1e9a23(0x1d0)])[_0x1e9a23(0x4e4)]("id-ID"),
    );
  const _0x10d7b6 = await checkNorthpayPinStatus();
  if (!_0x10d7b6) {
    showIosModal(_0x1e9a23(0x210));
    return;
  }
  showTransferPinModal(_0x3adda3, _0x510126, _0x2c6539, selectedTransferAmount);
}
async function checkNorthpayPinStatus() {
  const _0x722a89 = _0x201e02;
  try {
    const _0x5d1b54 = await fetch(_d(_0x722a89(0x1d9)), {
        credentials: _0x722a89(0x49f),
      }),
      _0x22cac8 = await _0x5d1b54[_0x722a89(0x4d2)]();
    return !!(
      _0x22cac8[_0x722a89(0x3af)] &&
      _0x22cac8[_0x722a89(0x24c)] &&
      _0x22cac8["settings"][_0x722a89(0x384)]
    );
  } catch (_0x1d3835) {
    return ![];
  }
}
function showTransferPinModal(_0x4c9739, _0x349e97, _0x89e9a, _0x43ffca) {
  const _0x4c1a03 = _0x201e02,
    _0x3652dc = parseInt(_0x4c9739["admin_fee"]) || 0x0,
    _0x3ee09e = _0x43ffca + _0x3652dc,
    _0x1233f7 = (_0x40f1e9) =>
      new Intl[_0x4c1a03(0x45a)](_0x4c1a03(0x1d3))[_0x4c1a03(0x4a6)](_0x40f1e9),
    _0x4efc64 = document[_0x4c1a03(0x325)]("div");
  (_0x4efc64["id"] = _0x4c1a03(0x451)),
    (_0x4efc64["style"][_0x4c1a03(0x18b)] =
      "position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(223,65,79,0.5);"),
    (_0x4efc64[_0x4c1a03(0x411)] = function (_0x2f125c) {
      const _0x1e9c61 = _0x4c1a03;
      if (_0x2f125c[_0x1e9c61(0x42a)] === _0x4efc64) _0x4efc64["remove"]();
    }),
    document[_0x4c1a03(0x1e5)][_0x4c1a03(0x223)](_0x4efc64);
  const _0x53d277 = document[_0x4c1a03(0x325)]("div");
  (_0x53d277[_0x4c1a03(0x2e3)][_0x4c1a03(0x18b)] = _0x4c1a03(0x300)),
    (_0x53d277["innerHTML"] =
      _0x4c1a03(0x4a2) +
      escapeHtml(_0x4c9739[_0x4c1a03(0x302)]) +
      _0x4c1a03(0x427) +
      escapeHtml(_0x349e97) +
      _0x4c1a03(0x354) +
      escapeHtml(_0x89e9a) +
      _0x4c1a03(0x474) +
      _0x1233f7(_0x3ee09e) +
      "</span>\x0a\x20\x20\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22text-center\x20mb-3\x20text-[12px]\x20text-gray-400\x22>Masukkan\x20PIN\x206\x20digit\x20untuk\x20konfirmasi\x20transfer</div>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22flex\x20justify-center\x20gap-2\x20mb-4\x22\x20id=\x22transfer-pin-boxes\x22></div>\x0a\x20\x20\x20\x20\x20\x20<div\x20id=\x22transfer-pin-err\x22\x20class=\x22text-center\x20text-[12px]\x20text-red-500\x20mb-2\x20hidden\x22></div>\x0a\x20\x20\x20\x20\x20\x20<button\x20id=\x22transfer-pin-submit\x22\x20class=\x22w-full\x20bg-[#DF414F]\x20hover:bg-[#c73441]\x20text-white\x20font-bold\x20py-3\x20text-[13px]\x20transition\x22\x20disabled>Konfirmasi\x20Transfer</button>\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22text-center\x20mt-3\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<button\x20class=\x22text-[11px]\x20text-gray-400\x20underline\x22\x20onclick=\x22document.getElementById(\x27transfer-pin-overlay\x27)&&document.getElementById(\x27transfer-pin-overlay\x27).remove()\x22>Batal</button>\x0a\x20\x20\x20\x20\x20\x20</div>\x0a\x20\x20\x20\x20</div>\x0a\x20\x20"),
    _0x4efc64[_0x4c1a03(0x223)](_0x53d277);
  const _0x150fd7 = document[_0x4c1a03(0x33a)](_0x4c1a03(0x34c)),
    _0x5bb8fd = [];
  for (let _0x1b2bd4 = 0x0; _0x1b2bd4 < 0x6; _0x1b2bd4++) {
    const _0x1189d1 = document["createElement"](_0x4c1a03(0x424));
    (_0x1189d1[_0x4c1a03(0x273)] = _0x4c1a03(0x281)),
      (_0x1189d1[_0x4c1a03(0x173)] = 0x1),
      (_0x1189d1[_0x4c1a03(0x2ef)] = "numeric"),
      (_0x1189d1[_0x4c1a03(0x4a8)] = _0x4c1a03(0x2ba)),
      _0x1189d1[_0x4c1a03(0x53c)](_0x4c1a03(0x20c), String(_0x1b2bd4)),
      (_0x1189d1[_0x4c1a03(0x2e3)][_0x4c1a03(0x18b)] = _0x4c1a03(0x1bb)),
      _0x150fd7[_0x4c1a03(0x223)](_0x1189d1),
      _0x5bb8fd[_0x4c1a03(0x585)](_0x1189d1);
  }
  const _0x257e84 = document[_0x4c1a03(0x33a)](_0x4c1a03(0x3ee)),
    _0x566a5f = document["getElementById"]("transfer-pin-err");
  function _0x4f9f06() {
    const _0x515609 = _0x4c1a03;
    _0x257e84["disabled"] = !_0x5bb8fd["every"](
      (_0x379d62) => _0x379d62[_0x515609(0x21b)][_0x515609(0x353)] === 0x1,
    );
  }
  _0x5bb8fd[_0x4c1a03(0x2e9)]((_0x120f48, _0x2d38b3) => {
    const _0x27daf6 = _0x4c1a03;
    _0x120f48[_0x27daf6(0x41c)]("input", function () {
      const _0x2d091d = _0x27daf6,
        _0x3e46bb = this[_0x2d091d(0x21b)]["replace"](/[^0-9]/g, "");
      this[_0x2d091d(0x21b)] = _0x3e46bb[_0x2d091d(0x194)](-0x1);
      if (_0x3e46bb && _0x2d38b3 < 0x5)
        _0x5bb8fd[_0x2d38b3 + 0x1][_0x2d091d(0x1f3)]();
      _0x4f9f06();
    }),
      _0x120f48[_0x27daf6(0x41c)](_0x27daf6(0x2e6), function (_0x5997bf) {
        const _0x531f33 = _0x27daf6;
        if (
          _0x5997bf[_0x531f33(0x231)] === _0x531f33(0x31f) &&
          !this["value"] &&
          _0x2d38b3 > 0x0
        )
          _0x5bb8fd[_0x2d38b3 - 0x1][_0x531f33(0x1f3)]();
      });
  }),
    _0x257e84[_0x4c1a03(0x41c)]("click", async function () {
      const _0x4cb632 = _0x4c1a03,
        _0x255d57 = _0x5bb8fd[_0x4cb632(0x2e8)](
          (_0x2da906) => _0x2da906[_0x4cb632(0x21b)],
        )[_0x4cb632(0x24e)]("");
      if (_0x255d57[_0x4cb632(0x353)] !== 0x6) {
        (_0x566a5f[_0x4cb632(0x20a)] = _0x4cb632(0x49d)),
          _0x566a5f["classList"]["remove"](_0x4cb632(0x304));
        return;
      }
      (_0x257e84["disabled"] = !![]),
        (_0x257e84[_0x4cb632(0x20a)] = _0x4cb632(0x2f9)),
        _0x566a5f[_0x4cb632(0x33e)][_0x4cb632(0x490)](_0x4cb632(0x304));
      try {
        const _0x5a2863 = await fetch(_d(_0x4cb632(0x4bc)), {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON[_0x4cb632(0x232)]({ pin: _0x255d57 }),
        })[_0x4cb632(0x233)]((_0x4e6090) => _0x4e6090[_0x4cb632(0x4d2)]());
        if (!_0x5a2863[_0x4cb632(0x3af)]) {
          (_0x566a5f["textContent"] = _0x5a2863["message"] || _0x4cb632(0x2ea)),
            _0x566a5f[_0x4cb632(0x33e)][_0x4cb632(0x4df)](_0x4cb632(0x304)),
            _0x5bb8fd[_0x4cb632(0x2e9)]((_0x5e6b07) => {
              const _0x4a2a36 = _0x4cb632;
              _0x5e6b07[_0x4a2a36(0x21b)] = "";
            }),
            _0x5bb8fd[0x0]["focus"](),
            (_0x257e84["disabled"] = ![]),
            (_0x257e84[_0x4cb632(0x20a)] = _0x4cb632(0x274));
          return;
        }
        _0x4efc64[_0x4cb632(0x4df)](),
          await doNorthpayTransfer(_0x4c9739, _0x349e97, _0x89e9a, _0x43ffca);
      } catch (_0x144495) {
        (_0x566a5f[_0x4cb632(0x20a)] = _0x4cb632(0x2cc)),
          _0x566a5f[_0x4cb632(0x33e)][_0x4cb632(0x4df)](_0x4cb632(0x304)),
          (_0x257e84[_0x4cb632(0x2cf)] = ![]),
          (_0x257e84[_0x4cb632(0x20a)] = _0x4cb632(0x274));
      }
    }),
    _0x5bb8fd[0x0][_0x4c1a03(0x1f3)]();
}
async function doNorthpayTransfer(_0x4572ce, _0x308d86, _0x3035f6, _0x451382) {
  const _0x36fbd1 = _0x201e02,
    _0x15f03b = await getCsrfToken(),
    _0x1f7d40 = document["getElementById"](_0x36fbd1(0x168));
  (_0x1f7d40[_0x36fbd1(0x2cf)] = !![]),
    (_0x1f7d40[_0x36fbd1(0x20a)] = _0x36fbd1(0x495));
  try {
    const _0x2dc0d4 = { "Content-Type": "application/json" };
    if (_0x15f03b) _0x2dc0d4[_0x36fbd1(0x480)] = _0x15f03b;
    const _0x63ec51 = await fetch(_d(_0x36fbd1(0x2aa)), {
        method: _0x36fbd1(0x571),
        credentials: _0x36fbd1(0x49f),
        headers: _0x2dc0d4,
        body: JSON[_0x36fbd1(0x232)]({
          methodId: _0x4572ce["id"],
          accountNumber: _0x308d86,
          accountName: _0x3035f6,
          amount: _0x451382,
        }),
      }),
      _0xce9e5e = await _0x63ec51[_0x36fbd1(0x4d2)]();
    _0xce9e5e["success"]
      ? ((document[_0x36fbd1(0x33a)]("transfer-account-number")[
          _0x36fbd1(0x21b)
        ] = ""),
        (document["getElementById"](_0x36fbd1(0x280))["value"] = ""),
        (document[_0x36fbd1(0x33a)](_0x36fbd1(0x252))[_0x36fbd1(0x21b)] = ""),
        (selectedTransferAmount = 0x0),
        (selectedTransferMethod = null),
        document[_0x36fbd1(0x3df)](".transfer-method-btn")[_0x36fbd1(0x2e9)](
          (_0x458ce0) =>
            _0x458ce0[_0x36fbd1(0x33e)][_0x36fbd1(0x4df)](
              _0x36fbd1(0x3d1),
              "bg-[#DF414F]/5",
              _0x36fbd1(0x450),
              _0x36fbd1(0x473),
            ),
        ),
        document[_0x36fbd1(0x33a)](_0x36fbd1(0x558))["classList"][
          _0x36fbd1(0x490)
        ]("hidden"),
        updateTransferAmountState(),
        loadTransferSection(),
        loadNorthpayData(),
        typeof showNorthpayTransferSuccess === _0x36fbd1(0x4ca)
          ? showNorthpayTransferSuccess({
              transferId: _0xce9e5e[_0x36fbd1(0x442)],
              userId: _currentUser ? _currentUser["id"] : "",
              methodName: _0x4572ce["method_name"],
              methodLogo: _0x4572ce[_0x36fbd1(0x1ac)],
              accountNumber: _0x308d86,
              accountName: _0x3035f6,
              amount: _0x451382,
              adminFee: parseInt(_0x4572ce[_0x36fbd1(0x3dc)]) || 0x0,
              total: _0x451382 + (parseInt(_0x4572ce[_0x36fbd1(0x3dc)]) || 0x0),
              status: "SUCCESS",
            })
          : showIosModal(
              _0xce9e5e[_0x36fbd1(0x35f)] ||
                "Permintaan\x20transfer\x20berhasil\x20dikirim",
            ))
      : showIosModal(
          _0xce9e5e[_0x36fbd1(0x35f)] ||
            "Gagal\x20mengirim\x20permintaan\x20transfer",
        );
  } catch (_0x22b565) {
    showIosModal(_0x36fbd1(0x39e));
  } finally {
    (_0x1f7d40[_0x36fbd1(0x20a)] = _0x36fbd1(0x2db)),
      updateTransferAmountState();
  }
}
let northpayHistoryTab = _0x201e02(0x247),
  historySectionLoading = ![];
async function loadNorthpayHistorySection() {
  const _0x535b32 = _0x201e02;
  if (historySectionLoading) return;
  historySectionLoading = !![];
  try {
    const [_0x53957d, _0x4456b0, _0x73f8c4] = await Promise[_0x535b32(0x387)]([
        fetch(_d("9kzs9xy|~rzk$9lkvkxmo"), { credentials: _0x535b32(0x49f) }),
        fetch(_d("9kzs9xy|~rzk$9rs}~y|$"), { credentials: _0x535b32(0x49f) }),
        fetch(_d(_0x535b32(0x213)), { credentials: _0x535b32(0x49f) }),
      ]),
      _0x170586 = await _0x53957d[_0x535b32(0x4d2)]();
    if (_0x170586[_0x535b32(0x3af)])
      updateNorthpayBalanceUI(_0x170586["balance"] || 0x0);
    const _0x3bec65 = await _0x4456b0[_0x535b32(0x4d2)]();
    _0x3bec65[_0x535b32(0x3af)] &&
      ((northpayHistoryLoaded = !![]),
      (showingAllHistory = ![]),
      (historyCache = _0x3bec65[_0x535b32(0x25f)] || []),
      (historyTotal = _0x3bec65["total"] || 0x0),
      renderNorthpayHistory());
    const _0x789b4e = await _0x73f8c4[_0x535b32(0x4d2)]();
    _0x789b4e["success"] &&
      ((transferHistoryLoaded = !![]),
      (showingAllTransferHistory = ![]),
      (transferHistoryCache = _0x789b4e[_0x535b32(0x25f)] || []),
      (transferHistoryTotal = _0x789b4e[_0x535b32(0x4be)] || 0x0),
      renderTransferHistory());
  } catch (_0x41f2b7) {
    console[_0x535b32(0x241)](
      "History\x20section\x20load\x20error:",
      _0x41f2b7,
    );
  } finally {
    historySectionLoading = ![];
  }
}
function switchNorthpayHistoryTab(_0x1abcff) {
  const _0x217783 = _0x201e02;
  northpayHistoryTab = _0x1abcff;
  const _0x1b9f47 = document[_0x217783(0x33a)]("northpay-history-tab-topup"),
    _0x295312 = document[_0x217783(0x33a)]("northpay-history-tab-transfer"),
    _0x3793e7 = document["getElementById"](_0x217783(0x584)),
    _0x22022d = document[_0x217783(0x33a)](_0x217783(0x51f)),
    _0x232e29 = ["border-[#DF414F]", _0x217783(0x374)],
    _0x24b9b9 = ["border-transparent", _0x217783(0x4f0)];
  if (_0x1abcff === "transfer") {
    _0x1b9f47 &&
      (_0x1b9f47[_0x217783(0x33e)][_0x217783(0x490)](..._0x24b9b9),
      _0x1b9f47[_0x217783(0x33e)][_0x217783(0x4df)](..._0x232e29));
    _0x295312 &&
      (_0x295312[_0x217783(0x33e)]["remove"](..._0x24b9b9),
      _0x295312[_0x217783(0x33e)][_0x217783(0x490)](..._0x232e29));
    if (_0x3793e7) _0x3793e7[_0x217783(0x33e)]["add"](_0x217783(0x304));
    if (_0x22022d) _0x22022d[_0x217783(0x33e)]["remove"](_0x217783(0x304));
  } else {
    _0x295312 &&
      (_0x295312["classList"][_0x217783(0x490)](..._0x24b9b9),
      _0x295312["classList"][_0x217783(0x4df)](..._0x232e29));
    _0x1b9f47 &&
      (_0x1b9f47["classList"][_0x217783(0x4df)](..._0x24b9b9),
      _0x1b9f47[_0x217783(0x33e)]["add"](..._0x232e29));
    if (_0x22022d)
      _0x22022d[_0x217783(0x33e)][_0x217783(0x490)](_0x217783(0x304));
    if (_0x3793e7)
      _0x3793e7[_0x217783(0x33e)][_0x217783(0x4df)](_0x217783(0x304));
  }
}
function renderTransferHistory() {
  const _0x43a64c = _0x201e02,
    _0x143602 = document[_0x43a64c(0x33a)](_0x43a64c(0x532));
  if (!_0x143602) return;
  const _0x4e8495 = document[_0x43a64c(0x33a)]("transfer-lihat-semua-btn");
  if (!transferHistoryCache || transferHistoryCache["length"] === 0x0) {
    _0x143602[_0x43a64c(0x235)] = _0x43a64c(0x472);
    if (_0x4e8495)
      _0x4e8495[_0x43a64c(0x33e)][_0x43a64c(0x490)](_0x43a64c(0x304));
    return;
  }
  const _0x80d440 = showingAllTransferHistory
    ? transferHistoryCache
    : transferHistoryCache[_0x43a64c(0x194)](0x0, 0x5);
  (_0x143602[_0x43a64c(0x235)] = _0x80d440[_0x43a64c(0x2e8)]((_0x3d46f9) => {
    const _0x10a678 = _0x43a64c,
      _0x5daf02 = {
        pending: "Menunggu",
        success: _0x10a678(0x24f),
        cancelled: _0x10a678(0x4e8),
      },
      _0x5c0171 = {
        pending: "text-yellow-600",
        success: _0x10a678(0x50b),
        cancelled: _0x10a678(0x55d),
      },
      _0x154efd = new Date(_0x3d46f9[_0x10a678(0x1bd)]),
      _0x5d5a6a = _0x154efd[_0x10a678(0x460)](_0x10a678(0x1d3), {
        hour: _0x10a678(0x16e),
        minute: "2-digit",
      }),
      _0x4f26c6 = _0x154efd["toLocaleDateString"](_0x10a678(0x1d3), {
        day: _0x10a678(0x4e3),
        month: "short",
        year: "numeric",
      }),
      _0xb75910 =
        _0x3d46f9["status"] === "pending"
          ? _0x10a678(0x3d4) +
            _0x3d46f9["id"] +
            ")\x22\x20class=\x22text-[10px]\x20text-[#DF414F]\x20underline\x20ml-2\x22>Batalkan</button>"
          : "";
    return (
      _0x10a678(0x3ba) +
      parseInt(_0x3d46f9[_0x10a678(0x555)])[_0x10a678(0x4e4)](
        _0x10a678(0x1d3),
      ) +
      _0x10a678(0x258) +
      escapeHtml(_0x3d46f9[_0x10a678(0x302)]) +
      _0x10a678(0x519) +
      _0xb75910 +
      _0x10a678(0x42f) +
      escapeHtml(_0x3d46f9["account_number"]) +
      _0x10a678(0x288) +
      escapeHtml(_0x3d46f9["account_name"]) +
      _0x10a678(0x2f2) +
      _0x4f26c6 +
      "\x20" +
      _0x5d5a6a +
      _0x10a678(0x2b4) +
      (_0x5c0171[_0x3d46f9[_0x10a678(0x3b4)]] || _0x10a678(0x4f0)) +
      "\x22>" +
      (_0x5daf02[_0x3d46f9[_0x10a678(0x3b4)]] || _0x3d46f9[_0x10a678(0x3b4)]) +
      _0x10a678(0x391)
    );
  })[_0x43a64c(0x24e)]("")),
    _0x4e8495 &&
      (_0x4e8495[_0x43a64c(0x33e)]["remove"](_0x43a64c(0x304)),
      _0x4e8495[_0x43a64c(0x33e)][_0x43a64c(0x2de)](
        _0x43a64c(0x304),
        transferHistoryCache[_0x43a64c(0x353)] <= 0x5,
      ),
      (_0x4e8495[_0x43a64c(0x20a)] = showingAllTransferHistory
        ? _0x43a64c(0x48f)
        : "Lihat\x20Semua"),
      (_0x4e8495[_0x43a64c(0x411)] = showingAllTransferHistory
        ? resetTransferHistory
        : loadAllTransferHistory));
}
async function loadAllTransferHistory() {
  const _0x11e264 = _0x201e02;
  try {
    const _0x4f54e1 = await fetch(_d(_0x11e264(0x560)), {
        credentials: _0x11e264(0x49f),
      }),
      _0x59d601 = await _0x4f54e1[_0x11e264(0x4d2)]();
    _0x59d601[_0x11e264(0x3af)] &&
      ((transferHistoryCache = _0x59d601[_0x11e264(0x25f)] || []),
      (transferHistoryTotal = _0x59d601["total"] || 0x0),
      (showingAllTransferHistory = !![]),
      renderTransferHistory());
  } catch (_0x3e6104) {
    console[_0x11e264(0x241)](
      "Load\x20all\x20transfer\x20history\x20error:",
      _0x3e6104,
    );
  }
}
function resetTransferHistory() {
  (showingAllTransferHistory = ![]), renderTransferHistory();
}
async function cancelNorthpayTransfer(_0x22df5a) {
  const _0x119395 = _0x201e02;
  if (!confirm(_0x119395(0x4c9))) return;
  try {
    const _0x1341eb = await fetch(_d(_0x119395(0x375)), {
        method: _0x119395(0x571),
        credentials: _0x119395(0x49f),
        headers: { "Content-Type": "application/json" },
        body: JSON[_0x119395(0x232)]({ transferId: _0x22df5a }),
      }),
      _0x580074 = await _0x1341eb[_0x119395(0x4d2)]();
    showIosModal(
      _0x580074[_0x119395(0x35f)] ||
        (_0x580074[_0x119395(0x3af)]
          ? "Transfer\x20dibatalkan"
          : _0x119395(0x47d)),
    ),
      _0x580074[_0x119395(0x3af)] &&
        (loadTransferSection(), loadNorthpayData());
  } catch (_0x1e0114) {
    showIosModal(_0x119395(0x39e));
  }
}
function markNotifRead() {
  const _0x151dc2 = _0x201e02,
    _0x4ade96 = document["getElementById"]("notif-dot");
  if (_0x4ade96) _0x4ade96["classList"][_0x151dc2(0x490)]("hidden");
}
let northpaySettingsCache = null;
async function loadNorthpaySettings() {
  const _0x1b6610 = _0x201e02;
  try {
    const _0x4c10d1 = await fetch(_d("9kzs9xy|~rzk$9}o~~sxq}"), {
        credentials: _0x1b6610(0x49f),
      }),
      _0x5cc2ca = await _0x4c10d1["json"]();
    _0x5cc2ca[_0x1b6610(0x3af)]
      ? ((northpaySettingsCache = _0x5cc2ca["settings"]),
        renderNorthpaySettings())
      : showIosModal(_0x1b6610(0x434) + _0x5cc2ca[_0x1b6610(0x35f)]);
  } catch (_0x1936ca) {
    console["error"]("Load\x20settings\x20error:", _0x1936ca),
      showIosModal(_0x1b6610(0x481));
  }
}
function showModal(_0x3f6fd6) {
  const _0x736cb7 = _0x201e02;
  let _0x2864c4 = document[_0x736cb7(0x33a)]("modal-overlay");
  if (!_0x2864c4) {
    (_0x2864c4 = document[_0x736cb7(0x325)](_0x736cb7(0x51a))),
      (_0x2864c4["id"] = _0x736cb7(0x1ef)),
      (_0x2864c4[_0x736cb7(0x27f)] =
        "fixed\x20inset-0\x20z-[9998]\x20hidden\x20items-center\x20justify-center\x20bg-black/50"),
      (_0x2864c4["onclick"] = function (_0x583764) {
        const _0x1815d4 = _0x736cb7;
        if (_0x583764[_0x1815d4(0x42a)] === this) closeModal();
      }),
      document[_0x736cb7(0x1e5)][_0x736cb7(0x223)](_0x2864c4);
    const _0x1a3196 = document["createElement"](_0x736cb7(0x51a));
    (_0x1a3196["id"] = "modal-body"),
      (_0x1a3196[_0x736cb7(0x27f)] = _0x736cb7(0x1b7)),
      _0x2864c4[_0x736cb7(0x223)](_0x1a3196);
  }
  const _0x2eca99 = document[_0x736cb7(0x33a)](_0x736cb7(0x390));
  if (!_0x2eca99) return;
  (_0x2eca99[_0x736cb7(0x235)] = _0x3f6fd6),
    _0x2864c4[_0x736cb7(0x33e)][_0x736cb7(0x4df)]("hidden"),
    _0x2864c4["classList"][_0x736cb7(0x490)](_0x736cb7(0x1d4));
}
function closeModal() {
  const _0x3644f2 = _0x201e02,
    _0x428311 = document[_0x3644f2(0x33a)](_0x3644f2(0x1ef));
  if (!_0x428311) return;
  _0x428311["classList"][_0x3644f2(0x490)](_0x3644f2(0x304)),
    _0x428311["classList"][_0x3644f2(0x4df)](_0x3644f2(0x1d4));
}
function showNorthpayForm(_0x2892f2, _0x162722) {
  const _0xd0dfce = _0x201e02,
    _0x940037 = document[_0xd0dfce(0x33a)](_0xd0dfce(0x40b)),
    _0x4ea2a5 = document["getElementById"]("northpay-form-content");
  if (_0x940037) _0x940037[_0xd0dfce(0x20a)] = _0x2892f2;
  if (_0x4ea2a5) _0x4ea2a5[_0xd0dfce(0x235)] = _0x162722;
  document["title"] = _0x2892f2 + _0xd0dfce(0x1fd);
  const _0x1f3b1f = new URL(window[_0xd0dfce(0x43b)]);
  _0x1f3b1f[_0xd0dfce(0x2fe)][_0xd0dfce(0x22b)](
    _0xd0dfce(0x1de),
    "northpayForm",
  ),
    _0x1f3b1f[_0xd0dfce(0x2fe)]["set"](
      _0xd0dfce(0x54d),
      encodeURIComponent(_0x2892f2),
    ),
    history["replaceState"](null, "", _0x1f3b1f[_0xd0dfce(0x2b3)]()),
    switchAccountTab(_0xd0dfce(0x4b0));
}
function setToggleState(_0x4ee502, _0x57d6c0) {
  const _0xade55a = _0x201e02;
  if (!_0x4ee502) return;
  _0x4ee502["setAttribute"](
    _0xade55a(0x4f4),
    _0x57d6c0 ? _0xade55a(0x33b) : _0xade55a(0x20d),
  ),
    (_0x4ee502[_0xade55a(0x2e3)]["backgroundColor"] = _0x57d6c0
      ? _0xade55a(0x266)
      : _0xade55a(0x454));
  const _0x28aba5 = _0x4ee502[_0xade55a(0x4b8)](_0xade55a(0x255));
  if (_0x28aba5)
    _0x28aba5[_0xade55a(0x2e3)][_0xade55a(0x3f4)] = _0x57d6c0
      ? _0xade55a(0x548)
      : _0xade55a(0x180);
}
function getToggleState(_0x51909c) {
  const _0x24949c = _0x201e02;
  return _0x51909c
    ? _0x51909c[_0x24949c(0x19c)](_0x24949c(0x4f4)) === _0x24949c(0x33b)
    : ![];
}
function renderNorthpaySettings() {
  const _0x3e428a = _0x201e02;
  if (!northpaySettingsCache) return;
  const _0x8f5ef2 = northpaySettingsCache,
    _0x3aafb6 = document[_0x3e428a(0x33a)]("pin-status");
  if (_0x3aafb6)
    _0x3aafb6[_0x3e428a(0x20a)] = _0x8f5ef2[_0x3e428a(0x384)]
      ? _0x3e428a(0x396)
      : _0x3e428a(0x34a);
  const _0x1d60b7 = document[_0x3e428a(0x33a)](_0x3e428a(0x262));
  if (_0x1d60b7)
    _0x1d60b7[_0x3e428a(0x20a)] = _0x8f5ef2[_0x3e428a(0x2c7)]
      ? _0x3e428a(0x396)
      : "Belum\x20diatur";
  const _0x4a7669 = document[_0x3e428a(0x33a)](_0x3e428a(0x3ef));
  setToggleState(_0x4a7669, _0x8f5ef2[_0x3e428a(0x27b)]);
  const _0x4c29ec = document[_0x3e428a(0x33a)]("daily-limit-input");
  if (_0x4c29ec)
    _0x4c29ec[_0x3e428a(0x21b)] = _0x8f5ef2[_0x3e428a(0x419)]
      ? _0x8f5ef2["dailyLimit"][_0x3e428a(0x2b3)]()
      : _0x3e428a(0x1d1);
  const _0xbb3b0c = document[_0x3e428a(0x33a)]("auto-topup-toggle");
  setToggleState(_0xbb3b0c, _0x8f5ef2["autoTopupEnabled"]);
  const _0x59f91d = document[_0x3e428a(0x33a)](_0x3e428a(0x166));
  setToggleState(_0x59f91d, _0x8f5ef2[_0x3e428a(0x287)]);
  const _0x2636ce = document[_0x3e428a(0x33a)](_0x3e428a(0x415));
  if (_0x2636ce)
    _0x2636ce["value"] = _0x8f5ef2[_0x3e428a(0x2bc)]
      ? _0x8f5ef2[_0x3e428a(0x2bc)][_0x3e428a(0x2b3)]()
      : "";
  const _0x303e31 = document[_0x3e428a(0x33a)](_0x3e428a(0x53e));
  if (_0x303e31)
    _0x303e31[_0x3e428a(0x21b)] = _0x8f5ef2[_0x3e428a(0x3d6)]
      ? _0x8f5ef2["autoTopupThreshold"]["toString"]()
      : "";
}
function openNorthpaySettings() {
  const _0x464b05 = _0x201e02;
  switchAccountTab(_0x464b05(0x467));
}
function showSetPinModal(_0x45f731 = ![]) {
  const _0x1ceacb = _0x201e02,
    _0x1d36f2 = northpaySettingsCache?.[_0x1ceacb(0x384)],
    _0x58eb61 = _0x45f731 || _0x1d36f2 ? "Ubah\x20PIN" : _0x1ceacb(0x503),
    _0xf28ebc = _0x1d36f2 ? _0x1ceacb(0x470) : _0x1ceacb(0x382),
    _0x3f3735 =
      _0x1ceacb(0x4d7) +
      _0xf28ebc +
      _0x1ceacb(0x179) +
      (_0x1d36f2
        ? "\x0a\x20\x20\x20\x20\x20\x20<div\x20class=\x22mb-4\x22>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<label\x20class=\x22text-xs\x20font-medium\x20text-gray-700\x20mb-1\x20block\x22>PIN\x20SAAT\x20INI</label>\x0a\x20\x20\x20\x20\x20\x20\x20\x20<input\x20type=\x22password\x22\x20id=\x22current-pin\x22\x20maxlength=\x226\x22\x20pattern=\x22[0-9]*\x22\x20inputmode=\x22numeric\x22\x20\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20class=\x22w-full\x20px-4\x20py-1\x20border\x20border-gray-200\x20text-center\x20text-lg\x20tracking-widest\x20focus:border-[#DF414F]\x20focus:outline-none\x22\x20\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20placeholder=\x22-\x20-\x20-\x20-\x20-\x20-\x22\x20required>\x0a\x20\x20\x20\x20\x20\x20</div>"
        : "") +
      _0x1ceacb(0x3fc) +
      _0x1d36f2 +
      _0x1ceacb(0x338);
  showNorthpayForm(_0x58eb61, _0x3f3735);
}
async function savePin(_0x9ce984) {
  const _0x58ed95 = _0x201e02,
    _0x3c490f =
      document[_0x58ed95(0x33a)](_0x58ed95(0x459))?.[_0x58ed95(0x21b)] || "",
    _0x562add =
      document[_0x58ed95(0x33a)](_0x58ed95(0x20b))?.[_0x58ed95(0x21b)] || "",
    _0x24d6a7 =
      document[_0x58ed95(0x33a)]("confirm-pin")?.[_0x58ed95(0x21b)] || "";
  if (_0x9ce984 && !_0x3c490f) return showIosModal(_0x58ed95(0x193));
  if (!_0x562add || !/^\d{6}$/[_0x58ed95(0x2ed)](_0x562add))
    return showIosModal(_0x58ed95(0x188));
  if (/^(\d)\1{5}$/[_0x58ed95(0x2ed)](_0x562add))
    return showIosModal(_0x58ed95(0x445));
  if (
    /^012345|^123456|^234567|^345678|^456789|^567890|^678901|^789012|^890123|^901234/[
      "test"
    ](_0x562add)
  )
    return showIosModal(_0x58ed95(0x237));
  if (_0x562add !== _0x24d6a7) return showIosModal(_0x58ed95(0x313));
  const _0x47f610 = event[_0x58ed95(0x42a)];
  (_0x47f610[_0x58ed95(0x2cf)] = !![]),
    (_0x47f610[_0x58ed95(0x20a)] = _0x58ed95(0x3f9));
  try {
    const _0x119ee6 = await fetch(_d(_0x58ed95(0x306)), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON[_0x58ed95(0x232)]({
          currentPin: _0x9ce984 ? _0x3c490f : "",
          newPin: _0x562add,
        }),
      }),
      _0x11ff14 = await _0x119ee6[_0x58ed95(0x4d2)]();
    _0x11ff14[_0x58ed95(0x3af)]
      ? (switchAccountTab("northpaySettings"),
        showIosModal(_0x11ff14["message"]),
        loadNorthpaySettings())
      : showIosModal(_0x11ff14[_0x58ed95(0x35f)]);
  } catch (_0x7ebf12) {
    showIosModal(_0x58ed95(0x24a));
  } finally {
    (_0x47f610["disabled"] = ![]),
      (_0x47f610["textContent"] = _0x58ed95(0x583));
  }
}
function showForgotPinModal() {
  const _0x12bc2b = _0x201e02;
  if (!northpaySettingsCache?.[_0x12bc2b(0x2c7)])
    return showIosModal(_0x12bc2b(0x301));
  const _0x4561f4 =
    _0x12bc2b(0x4de) +
    northpaySettingsCache["securityQuestion"] +
    _0x12bc2b(0x4f6);
  showNorthpayForm(_0x12bc2b(0x58a), _0x4561f4);
}
async function resetPin() {
  const _0x39db0c = _0x201e02,
    _0x1df7c0 =
      document[_0x39db0c(0x33a)](_0x39db0c(0x3e2))?.[_0x39db0c(0x21b)] || "",
    _0x246f2b =
      document["getElementById"](_0x39db0c(0x446))?.[_0x39db0c(0x21b)] || "",
    _0x222731 =
      document[_0x39db0c(0x33a)](_0x39db0c(0x3f1))?.[_0x39db0c(0x21b)] || "";
  if (!_0x1df7c0) return showIosModal(_0x39db0c(0x30f));
  if (!_0x246f2b || !/^\d{6}$/[_0x39db0c(0x2ed)](_0x246f2b))
    return showIosModal(_0x39db0c(0x188));
  if (/^(\d)\1{5}$/[_0x39db0c(0x2ed)](_0x246f2b))
    return showIosModal("PIN\x20tidak\x20boleh\x20sama\x20semua");
  if (_0x246f2b !== _0x222731) return showIosModal(_0x39db0c(0x313));
  const _0x2e4962 = event[_0x39db0c(0x42a)];
  (_0x2e4962[_0x39db0c(0x2cf)] = !![]),
    (_0x2e4962["textContent"] = _0x39db0c(0x41d));
  try {
    const _0x4abe57 = await fetch(_d(_0x39db0c(0x3cc)), {
        method: _0x39db0c(0x571),
        credentials: _0x39db0c(0x49f),
        headers: { "Content-Type": "application/json" },
        body: JSON["stringify"]({
          securityAnswer: _0x1df7c0,
          newPin: _0x246f2b,
        }),
      }),
      _0x487e69 = await _0x4abe57["json"]();
    _0x487e69[_0x39db0c(0x3af)]
      ? (switchAccountTab("northpaySettings"),
        showIosModal(_0x487e69[_0x39db0c(0x35f)]),
        loadNorthpaySettings())
      : showIosModal(_0x487e69[_0x39db0c(0x35f)]);
  } catch (_0x290880) {
    showIosModal("Terjadi\x20kesalahan");
  } finally {
    (_0x2e4962[_0x39db0c(0x2cf)] = ![]),
      (_0x2e4962["textContent"] = _0x39db0c(0x565));
  }
}
function showSecurityQuestionModal() {
  const _0x4d2aeb = _0x201e02,
    _0x213671 = northpaySettingsCache?.[_0x4d2aeb(0x4c2)] || "",
    _0x21831b = northpaySettingsCache?.[_0x4d2aeb(0x2c7)],
    _0x56a3a5 =
      _0x4d2aeb(0x190) +
      (_0x213671 === _0x4d2aeb(0x3ce) ? "selected" : "") +
      _0x4d2aeb(0x363) +
      (_0x213671 === _0x4d2aeb(0x498) ? "selected" : "") +
      ">Nama\x20hewan\x20peliharaan\x20pertama?</option>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<option\x20value=\x22Kota\x20kelahiran\x20Anda?\x22\x20" +
      (_0x213671 === "Kota\x20kelahiran\x20Anda?" ? _0x4d2aeb(0x19f) : "") +
      _0x4d2aeb(0x256) +
      (_0x213671 === _0x4d2aeb(0x47a) ? _0x4d2aeb(0x19f) : "") +
      ">Nama\x20sekolah\x20dasar\x20Anda?</option>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<option\x20value=\x22Makanan\x20favorit\x20Anda?\x22\x20" +
      (_0x213671 === _0x4d2aeb(0x1a0) ? _0x4d2aeb(0x19f) : "") +
      _0x4d2aeb(0x186);
  showNorthpayForm(_0x21831b ? _0x4d2aeb(0x1b6) : _0x4d2aeb(0x4f2), _0x56a3a5);
}
async function saveSecurityQuestion() {
  const _0x5d34fd = _0x201e02,
    _0x1b6cbd =
      document["getElementById"](_0x5d34fd(0x3ea))?.[_0x5d34fd(0x21b)] || "",
    _0x5cb818 = document["getElementById"](_0x5d34fd(0x2ec))?.["value"] || "";
  if (!_0x1b6cbd) return showIosModal(_0x5d34fd(0x2d1));
  if (!_0x5cb818) return showIosModal("Jawaban\x20wajib\x20diisi");
  const _0x556200 = event[_0x5d34fd(0x42a)];
  (_0x556200[_0x5d34fd(0x2cf)] = !![]),
    (_0x556200[_0x5d34fd(0x20a)] = _0x5d34fd(0x3f9));
  try {
    const _0x5b990b = await fetch(_d(_0x5d34fd(0x1c6)), {
        method: _0x5d34fd(0x571),
        credentials: _0x5d34fd(0x49f),
        headers: { "Content-Type": _0x5d34fd(0x518) },
        body: JSON[_0x5d34fd(0x232)]({
          question: _0x1b6cbd,
          answer: _0x5cb818,
        }),
      }),
      _0x46ac0c = await _0x5b990b[_0x5d34fd(0x4d2)]();
    _0x46ac0c["success"]
      ? (switchAccountTab(_0x5d34fd(0x467)),
        showIosModal(_0x46ac0c["message"]),
        loadNorthpaySettings())
      : showIosModal(_0x46ac0c[_0x5d34fd(0x35f)]);
  } catch (_0x1de41f) {
    showIosModal(_0x5d34fd(0x24a));
  } finally {
    (_0x556200[_0x5d34fd(0x2cf)] = ![]),
      (_0x556200[_0x5d34fd(0x20a)] = _0x5d34fd(0x583));
  }
}
async function saveDailyLimit() {
  const _0x51e554 = _0x201e02,
    _0x413356 = parseInt(
      document["getElementById"](_0x51e554(0x4ac))?.[_0x51e554(0x21b)] || "0",
    );
  if (!_0x413356 || _0x413356 < 0x186a0 || _0x413356 > 0x2faf080)
    return showIosModal(_0x51e554(0x437));
  try {
    const _0x4a3ad2 = await fetch(_d(_0x51e554(0x471)), {
        method: _0x51e554(0x571),
        credentials: "include",
        headers: { "Content-Type": _0x51e554(0x518) },
        body: JSON[_0x51e554(0x232)]({ limit: _0x413356 }),
      }),
      _0x4d8021 = await _0x4a3ad2[_0x51e554(0x4d2)]();
    showIosModal(_0x4d8021[_0x51e554(0x35f)]);
  } catch (_0x41c1fe) {
    showIosModal(_0x51e554(0x24a));
  }
}
function toggleAutoTopup(_0x4d656d) {
  const _0x512cdc = _0x201e02,
    _0x368f46 = getToggleState(_0x4d656d);
  setToggleState(_0x4d656d, !_0x368f46);
  const _0x4fcd6b = document[_0x512cdc(0x33a)](_0x512cdc(0x39d));
  if (_0x4fcd6b)
    _0x4fcd6b[_0x512cdc(0x33e)]["toggle"](_0x512cdc(0x304), _0x368f46);
}
async function saveAutoTopupSettings() {
  const _0xb4ed54 = _0x201e02,
    _0x357fc8 = getToggleState(document[_0xb4ed54(0x33a)](_0xb4ed54(0x542))),
    _0x5ebf8d = parseInt(
      document[_0xb4ed54(0x33a)](_0xb4ed54(0x415))?.[_0xb4ed54(0x21b)] || "0",
    ),
    _0x7d95de = parseInt(
      document[_0xb4ed54(0x33a)](_0xb4ed54(0x53e))?.[_0xb4ed54(0x21b)] || "0",
    );
  if (_0x357fc8) {
    if (!_0x5ebf8d || _0x5ebf8d < 0x2710 || _0x5ebf8d > 0x7a120)
      return showIosModal(_0xb4ed54(0x2a8));
    if (!_0x7d95de || _0x7d95de < 0x1388 || _0x7d95de >= _0x5ebf8d)
      return showIosModal(_0xb4ed54(0x18a));
  }
  try {
    const _0x1ab9f3 = await fetch(_d(_0xb4ed54(0x1d2)), {
        method: _0xb4ed54(0x571),
        credentials: _0xb4ed54(0x49f),
        headers: { "Content-Type": _0xb4ed54(0x518) },
        body: JSON["stringify"]({
          enabled: _0x357fc8,
          amount: _0x5ebf8d,
          threshold: _0x7d95de,
        }),
      }),
      _0x42ce20 = await _0x1ab9f3[_0xb4ed54(0x4d2)]();
    showIosModal(_0x42ce20[_0xb4ed54(0x35f)]), loadNorthpaySettings();
  } catch (_0x56311c) {
    showIosModal(_0xb4ed54(0x24a));
  }
}
async function logoutAllDevices() {
  const _0x1a2a59 = _0x201e02;
  if (!confirm(_0x1a2a59(0x23c))) return;
  try {
    const _0x553fca = await fetch(_d("9kzs9xy|~rzk$9}o~~sxq}9vyqy\x20~7kvv"), {
        method: _0x1a2a59(0x571),
        credentials: _0x1a2a59(0x49f),
        headers: { "Content-Type": _0x1a2a59(0x518) },
      }),
      _0x2a98f2 = await _0x553fca["json"]();
    _0x2a98f2[_0x1a2a59(0x3af)]
      ? (showIosModal(_0x2a98f2[_0x1a2a59(0x35f)]),
        setTimeout(() => (window["location"]["href"] = "/"), 0x5dc))
      : showIosModal(_0x2a98f2["message"]);
  } catch (_0x4c6cdf) {
    showIosModal("Terjadi\x20kesalahan");
  }
}
function confirmDeleteAccount() {
  const _0x2ba024 = _0x201e02;
  confirm(_0x2ba024(0x550)) && showIosModal(_0x2ba024(0x1b8));
}
function showRegisteredDevices() {
  const _0x5bbe33 = _0x201e02,
    _0x24d19f = _currentUser?.[_0x5bbe33(0x278)] || _0x5bbe33(0x3bf),
    _0x69532a = _currentUser?.[_0x5bbe33(0x570)] || "",
    _0x11a7d0 = _0x69532a ? parseDeviceName(_0x69532a) : _0x5bbe33(0x3bf),
    _0x526b7e =
      _currentUser?.[_0x5bbe33(0x1f8)] ||
      _currentUser?.[_0x5bbe33(0x1bd)] ||
      "",
    _0x592cac =
      _0x5bbe33(0x4e0) +
      (_0x11a7d0 || _0x5bbe33(0x56c)) +
      "</p>\x0a\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20\x20<p\x20class=\x22text-[11px]\x20text-gray-500\x20mt-0.5\x22>IP:\x20" +
      _0x24d19f +
      _0x5bbe33(0x1fc) +
      (_0x69532a
        ? "<p\x20class=\x22text-[11px]\x20text-gray-400\x20truncate\x20max-w-[280px]\x22\x20title=\x22" +
          escapeHtml(_0x69532a) +
          "\x22>" +
          escapeHtml(_0x69532a) +
          "</p>"
        : "") +
      _0x5bbe33(0x3e4) +
      (_0x526b7e
        ? new Date(_0x526b7e)[_0x5bbe33(0x4e4)](_0x5bbe33(0x1d3), {
            day: _0x5bbe33(0x4e3),
            month: _0x5bbe33(0x358),
            year: "numeric",
            hour: "2-digit",
            minute: _0x5bbe33(0x16e),
          })
        : "-") +
      _0x5bbe33(0x1ab);
  showNorthpayForm(_0x5bbe33(0x1c5), _0x592cac);
}
function parseDeviceName(_0x2cfa12) {
  const _0x37c06f = _0x201e02;
  if (!_0x2cfa12) return _0x37c06f(0x3bf);
  if (_0x2cfa12["includes"](_0x37c06f(0x1ed))) {
    const _0x2872c3 = _0x2cfa12[_0x37c06f(0x356)](/Android\s+([\d.]+)/);
    return "Android" + (_0x2872c3 ? "\x20" + _0x2872c3[0x1] : "");
  }
  if (
    _0x2cfa12[_0x37c06f(0x4d0)](_0x37c06f(0x47b)) ||
    _0x2cfa12[_0x37c06f(0x4d0)](_0x37c06f(0x4e9))
  ) {
    const _0x43cb58 = _0x2cfa12["match"](/OS\s+([\d_]+)/);
    return (
      _0x37c06f(0x41f) +
      (_0x43cb58 ? "\x20" + _0x43cb58[0x1]["replace"](/_/g, ".") : "")
    );
  }
  if (_0x2cfa12[_0x37c06f(0x4d0)]("Windows")) {
    const _0x19ea9a = _0x2cfa12[_0x37c06f(0x356)](/Windows\s+NT\s+([\d.]+)/);
    return _0x37c06f(0x345) + (_0x19ea9a ? "\x20" + _0x19ea9a[0x1] : "");
  }
  if (_0x2cfa12[_0x37c06f(0x4d0)]("Mac\x20OS\x20X")) {
    const _0x14c91d = _0x2cfa12[_0x37c06f(0x356)](/Mac OS X\s+([\d_]+)/);
    return (
      "macOS" +
      (_0x14c91d ? "\x20" + _0x14c91d[0x1][_0x37c06f(0x477)](/_/g, ".") : "")
    );
  }
  if (_0x2cfa12[_0x37c06f(0x4d0)](_0x37c06f(0x21e))) return _0x37c06f(0x21e);
  if (_0x2cfa12[_0x37c06f(0x4d0)](_0x37c06f(0x228))) return _0x37c06f(0x228);
  if (_0x2cfa12[_0x37c06f(0x4d0)]("Firefox")) return "Firefox";
  if (_0x2cfa12[_0x37c06f(0x4d0)](_0x37c06f(0x581))) return "Safari";
  return _0x37c06f(0x56c);
}
function updateDeviceCount() {
  const _0xd640e3 = _0x201e02,
    _0x27b21e = document[_0xd640e3(0x33a)]("device-count");
  if (!_0x27b21e) return;
  const _0x202929 = _currentUser?.[_0xd640e3(0x278)] ? 0x1 : 0x0;
  _0x27b21e["textContent"] = _0x202929 + _0xd640e3(0x2cd);
}
async function toggleNorthpay(_0x79b44d) {
  const _0xe8a714 = _0x201e02,
    _0x32107c = getToggleState(_0x79b44d),
    _0x300845 = !_0x32107c;
  if (_0x32107c) {
    if (!confirm(_0xe8a714(0x215))) return;
  }
  try {
    const _0x2bb038 = await fetch(_d(_0xe8a714(0x1c1)), {
        method: _0xe8a714(0x571),
        credentials: _0xe8a714(0x49f),
        headers: { "Content-Type": _0xe8a714(0x518) },
        body: JSON["stringify"]({ enabled: _0x300845 }),
      }),
      _0x874e32 = await _0x2bb038["json"]();
    _0x874e32["success"]
      ? (setToggleState(_0x79b44d, _0x300845),
        showIosModal(_0x874e32[_0xe8a714(0x35f)]),
        loadNorthpaySettings())
      : showIosModal(_0x874e32["message"]);
  } catch (_0x209d55) {
    showIosModal("Terjadi\x20kesalahan");
  }
}
async function deleteNorthpayAccount() {
  const _0x304ea1 = _0x201e02;
  if (!confirm(_0x304ea1(0x362))) return;
  const _0x1c4829 = prompt(_0x304ea1(0x36b));
  if (!_0x1c4829) return;
  try {
    const _0x4795e1 = await window[_0x304ea1(0x2f3)](_0x1c4829);
    if (!_0x4795e1[_0x304ea1(0x3af)]) return showIosModal(_0x304ea1(0x2ea));
    const _0x4cbcb9 = await fetch(_d(_0x304ea1(0x3b6)), {
        method: _0x304ea1(0x571),
        credentials: _0x304ea1(0x49f),
        headers: { "Content-Type": "application/json" },
        body: JSON["stringify"]({ pin: _0x1c4829 }),
      }),
      _0x470bdd = await _0x4cbcb9[_0x304ea1(0x4d2)]();
    _0x470bdd[_0x304ea1(0x3af)]
      ? (showIosModal(_0x470bdd["message"]),
        setTimeout(() => window["location"][_0x304ea1(0x17f)](), 0x5dc))
      : showIosModal(_0x470bdd["message"]);
  } catch (_0x3f9b1e) {
    showIosModal(_0x304ea1(0x24a));
  }
}
async function toggleBiometric(_0x545f42) {
  const _0x1b2f92 = _0x201e02,
    _0x257b2d = getToggleState(_0x545f42);
  setToggleState(_0x545f42, !_0x257b2d);
  if (!_0x257b2d) {
    if (!window["PublicKeyCredential"])
      return (
        setToggleState(_0x545f42, ![]),
        showIosModal("Browser/perangkat\x20tidak\x20mendukung\x20biometrik")
      );
    try {
      const _0x18b490 = await navigator[_0x1b2f92(0x29d)][_0x1b2f92(0x25c)]({
          publicKey: {
            challenge: new Uint8Array(0x20),
            rp: { name: _0x1b2f92(0x297), id: window["location"]["hostname"] },
            user: {
              id: new TextEncoder()[_0x1b2f92(0x314)](
                String(_currentUser["id"]),
              ),
              name: _currentUser[_0x1b2f92(0x568)],
              displayName: _currentUser["name"],
            },
            pubKeyCredParams: [{ type: "public-key", alg: -0x7 }],
            authenticatorSelection: {
              authenticatorAttachment: _0x1b2f92(0x310),
              userVerification: _0x1b2f92(0x4cd),
            },
            timeout: 0xea60,
          },
        }),
        _0x17716a = btoa(
          JSON[_0x1b2f92(0x232)]({
            id: _0x18b490["id"],
            rawId: Array["from"](new Uint8Array(_0x18b490[_0x1b2f92(0x27a)])),
          }),
        ),
        _0x1bf1af = await fetch(_d(_0x1b2f92(0x4bf)), {
          method: _0x1b2f92(0x571),
          credentials: _0x1b2f92(0x49f),
          headers: { "Content-Type": _0x1b2f92(0x518) },
          body: JSON[_0x1b2f92(0x232)]({
            enabled: !![],
            deviceToken: _0x17716a,
          }),
        }),
        _0x4a3809 = await _0x1bf1af[_0x1b2f92(0x4d2)]();
      !_0x4a3809[_0x1b2f92(0x3af)]
        ? (setToggleState(_0x545f42, ![]),
          showIosModal(_0x4a3809[_0x1b2f92(0x35f)]))
        : showIosModal(_0x1b2f92(0x1e6));
    } catch (_0x119935) {
      setToggleState(_0x545f42, ![]),
        showIosModal(
          "Gagal\x20mengaktifkan\x20biometrik:\x20" + _0x119935["message"],
        );
    }
  } else
    try {
      const _0x4222ea = await fetch(_d(_0x1b2f92(0x4bf)), {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": _0x1b2f92(0x518) },
          body: JSON[_0x1b2f92(0x232)]({ enabled: ![] }),
        }),
        _0x46bccb = await _0x4222ea["json"]();
      !_0x46bccb[_0x1b2f92(0x3af)]
        ? (setToggleState(_0x545f42, !![]), showIosModal(_0x46bccb["message"]))
        : showIosModal(_0x1b2f92(0x3e9));
    } catch (_0x6a64da) {
      setToggleState(_0x545f42, !![]), showIosModal(_0x1b2f92(0x24a));
    }
}
window[_0x201e02(0x2f3)] = async function (_0x214649) {
  const _0x15cfa1 = _0x201e02;
  if (!_0x214649 || !/^\d{6}$/[_0x15cfa1(0x2ed)](_0x214649))
    return { success: ![], message: _0x15cfa1(0x37c) };
  try {
    const _0x4078c6 = await fetch(_d("9kzs9xy|~rzk$9}o~~sxq}9zsx9!o|sp$"), {
      method: _0x15cfa1(0x571),
      credentials: _0x15cfa1(0x49f),
      headers: { "Content-Type": "application/json" },
      body: JSON[_0x15cfa1(0x232)]({ pin: _0x214649 }),
    });
    return await _0x4078c6[_0x15cfa1(0x4d2)]();
  } catch (_0x3db983) {
    return { success: ![], message: _0x15cfa1(0x49c) };
  }
};
async function checkUnreadNotif() {
  const _0x4cccd4 = _0x201e02;
  try {
    const _0x41c6e9 = await fetch(_d(_0x4cccd4(0x18e)), {
        credentials: _0x4cccd4(0x49f),
      }),
      _0x3fdedd = await _0x41c6e9[_0x4cccd4(0x4d2)](),
      _0x3ac70c = parseInt(
        localStorage[_0x4cccd4(0x57a)](_0x4cccd4(0x187)) || "0",
      );
    if (_0x3fdedd["latestId"] > _0x3ac70c) {
      const _0x5a45ae = document[_0x4cccd4(0x33a)](_0x4cccd4(0x24d));
      if (_0x5a45ae)
        _0x5a45ae[_0x4cccd4(0x33e)][_0x4cccd4(0x4df)](_0x4cccd4(0x304));
    } else markNotifRead();
  } catch (_0x2d06ec) {}
}
checkUnreadNotif(), loadNorthpayBalance();
