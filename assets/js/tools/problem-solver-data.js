/* Problem Solver content: safe, no-tools checks only, ordered the way a
   technician would try them. Each problem ends with the likely cause if
   nothing helped, which goes into the WhatsApp booking message. */
window.SIPS = [
  {
    id: 'laptop', name: 'Laptop / Computer', bn: 'ল্যাপটপ / কম্পিউটার', icon: 'fa-solid fa-laptop', service: '/computer-laptop-service',
    problems: [
      { id: 'slow', name: 'Very slow or hangs', bn: 'খুব স্লো / হ্যাং করে', steps: [
        { t: 'Restart properly', d: 'Click Start → Power → Restart (not Shut down). Windows "Shut down" keeps old memory with Fast Startup, while Restart clears it. Check if it is still slow after 5 minutes.' },
        { t: 'Check what is using the computer', d: 'Press Ctrl + Shift + Esc to open Task Manager. If "Disk" sits near 100% for minutes, the hard disk is the bottleneck. If "Memory" is above 85%, close browser tabs and apps you are not using.' },
        { t: 'Stop apps that start by themselves', d: 'In Task Manager open the "Startup apps" tab. Right-click and Disable anything you do not need at startup, such as updaters, chat apps and games. Restart again.' },
        { t: 'Free up space on C: drive', d: 'Open This PC. If C: shows red or less than 15% free, open Settings → System → Storage → Temporary files and remove them. Move photos and videos to another drive.' },
        { t: 'Let updates finish', d: 'Open Settings → Windows Update. If updates are pending, install them and restart, then leave it on for 30 minutes. A half-finished update makes everything slow.' }
      ], cause: 'If the disk shows 100% most of the time, the old hard disk is the usual cause — an SSD upgrade often makes it many times faster. Low RAM (4 GB) is the next common reason.' },
      { id: 'nopower', name: "Won't turn on", bn: 'চালু হচ্ছে না', steps: [
        { t: 'Check the charger and socket', d: 'Plug the charger into a different wall socket you know works. Look for the charging light on the laptop. Check the charger cable for cuts or a burnt smell.' },
        { t: 'Do a power reset', d: 'Unplug the charger. If the battery is removable, take it out. Hold the power button for 30 seconds. Then connect only the charger (no battery) and press power.' },
        { t: 'Is it on but the screen is black?', d: 'Listen for the fan and look at the keyboard lights. If something lights up, connect a TV or monitor with HDMI and press Windows + P → Duplicate. If you see a picture there, the laptop screen or its cable is the problem.' },
        { t: 'For a desktop PC', d: 'Check the switch on the back of the power supply and the UPS. Try the computer plugged straight into the wall without the UPS.' }
      ], cause: 'If nothing lights up even on a known-good socket, the charger, the charging port or the motherboard power circuit is likely faulty. If lights come on but no picture, it is usually RAM, display or the screen cable.' },
      { id: 'heat', name: 'Gets hot, fan is loud, shuts down', bn: 'গরম হয়, ফ্যানের আওয়াজ, বন্ধ হয়ে যায়', steps: [
        { t: 'Use it on a hard surface', d: 'Beds, pillows and laps block the air vents underneath. Use it on a table, and keep the vents on the side and back clear.' },
        { t: 'Check what is working hard', d: 'Open Task Manager (Ctrl + Shift + Esc). If one app keeps the CPU high even when you are not using it, close it or uninstall it.' },
        { t: 'Choose a cooler power mode', d: 'In Settings → System → Power, choose "Balanced" or "Best power efficiency" instead of "Best performance".' }
      ], cause: 'Dust blocking the fan and dried thermal paste are the usual cause on laptops older than two years. A cleaning and fresh thermal paste usually fixes the heating and the noise.' },
      { id: 'screen', name: 'Screen lines, flicker or broken display', bn: 'স্ক্রিনে দাগ / ঝিকমিক', steps: [
        { t: 'Restart and watch the start-up logo', d: 'If the lines appear on the brand logo screen before Windows starts, it is hardware. If they appear only inside Windows, it may be the display driver.' },
        { t: 'Update or reinstall the display driver', d: 'Right-click Start → Device Manager → Display adapters. Right-click the adapter → Update driver. Restart.' },
        { t: 'Test with an external monitor', d: 'Connect a TV or monitor with HDMI. If the picture there is clean, the laptop panel or its cable is at fault, not the graphics chip.' },
        { t: 'Move the lid gently', d: 'Open and close the lid slowly. If the flicker changes with the angle, the display cable in the hinge is loose or worn.' }
      ], cause: 'Lines on the start-up logo or changes with the lid angle point to the screen panel or display cable, which a technician replaces. A clean external picture confirms the rest of the laptop is fine.' },
      { id: 'virus', name: 'Pop-ups, ads or virus warnings', bn: 'পপ-আপ, বিজ্ঞাপন, ভাইরাস', steps: [
        { t: 'Do not call numbers in pop-ups', d: 'Real companies never show a phone number in a warning pop-up. Close the browser with Ctrl + Shift + Esc → select the browser → End task. Never give remote access to anyone who calls you.' },
        { t: 'Remove browser notifications', d: 'In Chrome go to Settings → Privacy and security → Site settings → Notifications, and remove any site you do not recognise. Do the same in Edge.' },
        { t: 'Uninstall unknown programs', d: 'Settings → Apps → Installed apps. Sort by install date and uninstall anything you did not install yourself.' },
        { t: 'Run a full scan', d: 'Open Windows Security → Virus & threat protection → Scan options → Full scan. Let it finish and remove what it finds.' }
      ], cause: 'If pop-ups return after these steps, the malware is hidden deeper and the system needs a professional clean-up or a fresh Windows install with your data backed up first.' },
      { id: 'sound', name: 'No sound', bn: 'আওয়াজ আসছে না', steps: [
        { t: 'Check volume and output device', d: 'Click the speaker icon near the clock. Make sure it is not muted, and click the arrow next to the volume bar to pick the right output (laptop speakers, not a disconnected headphone or HDMI TV).' },
        { t: 'Unplug headphones and Bluetooth', d: 'Remove any headphones and turn Bluetooth off for a moment. Windows often keeps sending sound to a Bluetooth speaker that is out of range.' },
        { t: 'Run the sound troubleshooter', d: 'Right-click the speaker icon → Troubleshoot sound problems (or Settings → System → Sound → Troubleshoot). Let it apply the fixes it suggests.' },
        { t: 'Reinstall the audio driver', d: 'Right-click Start → Device Manager → Sound, video and game controllers. Right-click the audio device (Realtek, Intel, etc.) → Uninstall device, then restart. Windows reinstalls it.' }
      ], cause: 'If there is still no sound with the right output chosen, the speakers, audio jack or the sound chip may be faulty, which needs a hardware check.' },
      { id: 'wifi', name: "Wi-Fi not showing / won't connect", bn: 'ওয়াই-ফাই দেখাচ্ছে না', steps: [
        { t: 'Turn Wi-Fi and airplane mode off and on', d: 'Open the quick settings (Windows + A). Turn airplane mode off and Wi-Fi on. Many laptops also have an Fn key with a Wi-Fi symbol — press it once.' },
        { t: 'Forget the network and reconnect', d: 'Settings → Network & internet → Wi-Fi → Manage known networks. Click your network → Forget, then connect again with the password.' },
        { t: 'Reset the network settings', d: 'Settings → Network & internet → Advanced network settings → Network reset → Reset now. The laptop restarts and sets up networking fresh.' },
        { t: 'Check if the adapter is present', d: 'Right-click Start → Device Manager → Network adapters. If there is no "Wireless" or "Wi-Fi" entry, or it has a yellow mark, the driver or the Wi-Fi card is the problem.' }
      ], cause: 'A missing Wi-Fi adapter in Device Manager means a driver or Wi-Fi card fault. A technician can reinstall the driver or replace the card; a USB Wi-Fi adapter is a quick stop-gap.' },
      { id: 'keys', name: 'Keyboard or touchpad not working', bn: 'কিবোর্ড / টাচপ্যাড কাজ করছে না', steps: [
        { t: 'Check the touchpad lock key', d: 'Many laptops have an Fn key combination (often Fn + F6, F7 or F9) with a touchpad symbol that turns it off. Press it once. Also check Settings → Bluetooth & devices → Touchpad is On.' },
        { t: 'Restart and test in the BIOS', d: 'Restart the laptop. If the keys work in the start-up menu (press F2 or Del) but not in Windows, it is a driver or software issue, not hardware.' },
        { t: 'Try an external USB keyboard or mouse', d: 'If a USB keyboard works, you can keep working while the laptop keyboard is checked.' }
      ], cause: 'Keys that fail even before Windows starts usually mean a damaged keyboard or loose ribbon cable, often after a spill. Laptop keyboards can be replaced.' },
      { id: 'spill', name: 'Water or tea spilled on it', bn: 'জল / চা পড়ে গেছে', steps: [
        { t: 'Switch off and unplug immediately', d: 'Hold the power button until it turns off, unplug the charger and, if you can, remove the battery. Do not try to see if it still works — power on a wet board causes the real damage.' },
        { t: 'Drain it, upside down', d: 'Open it into a tent shape, keys facing down, so the liquid runs out. Wipe what you can reach with a dry cloth. Do not use a hair dryer on hot settings.' },
        { t: 'Do not switch it on for now', d: 'Rice does not help. Sugary tea or coffee leaves sticky residue that keeps causing short circuits even after it dries. The board needs to be opened and cleaned.' }
      ], cause: 'Liquid damage needs the laptop opened, cleaned and dried by a technician as soon as possible — the sooner, the higher the chance of saving it and your data.' }
    ]
  },
  {
    id: 'printer', name: 'Printer', bn: 'প্রিন্টার', icon: 'fa-solid fa-print', service: '/printer-service',
    problems: [
      { id: 'jam', name: 'Paper jam', bn: 'কাগজ আটকে যায়', steps: [
        { t: 'Switch off and remove paper gently', d: 'Turn the printer off and unplug it. Open the covers shown in its manual and pull the paper out slowly in the direction it travels, with both hands, so it does not tear.' },
        { t: 'Look for torn bits', d: 'Use a torch to check for small pieces of paper stuck inside. Even a tiny bit causes repeated jams.' },
        { t: 'Load paper correctly', d: 'Fan the stack, use dry paper of the right size, do not fill above the mark, and set the side guides so they just touch the paper.' }
      ], cause: 'Jams that keep coming back with good paper usually mean worn pickup rollers or a stuck part inside. Roller cleaning or replacement fixes it.' },
      { id: 'blank', name: 'Prints blank, faded or streaky', bn: 'ফাঁকা / হালকা / দাগ পড়া প্রিন্ট', steps: [
        { t: 'Check ink or toner level', d: 'Look at the ink tank level or the printer\'s status screen. For a laser printer, take the toner out and shake it gently from side to side, then refit.' },
        { t: 'Run head cleaning (inkjet / ink tank)', d: 'On the printer or in its software on the computer, run "Head Cleaning" once, then print a "Nozzle Check". Repeat at most twice; too many cleanings waste ink.' },
        { t: 'Print a test page', d: 'If the test page from the printer itself is fine, the problem is the computer driver or the file. Reinstall the printer driver from the maker\'s website.' }
      ], cause: 'Blank prints after cleaning usually mean dried or blocked print heads (inkjet) or an empty or faulty toner/drum (laser). Head unclogging or toner refilling is the fix.' },
      { id: 'offline', name: 'Shows offline / not printing', bn: 'অফলাইন দেখায় / প্রিন্ট হয় না', steps: [
        { t: 'Restart printer and computer', d: 'Turn both off for 30 seconds and back on. For a Wi-Fi printer also restart the router.' },
        { t: 'Clear stuck print jobs', d: 'Open Settings → Bluetooth & devices → Printers → your printer → Open print queue. Cancel all documents, then try again.' },
        { t: 'Choose the right printer', d: 'When you press Print, make sure the real printer is selected and not "Microsoft Print to PDF" or a copy named "(Copy 1)". Set the correct one as default.' },
        { t: 'Check the cable or Wi-Fi', d: 'Try a different USB port. For Wi-Fi printers, print the network report from the printer and check it is on the same Wi-Fi as the computer.' }
      ], cause: 'If the printer is still offline, the driver or the printer\'s network settings need to be reset and reinstalled, which takes about half an hour for a technician.' },
      { id: 'scan', name: 'Scanner not working', bn: 'স্ক্যানার কাজ করছে না', steps: [
        { t: 'Use the right app', d: 'On Windows, open the Windows Scan app or the printer maker\'s own app (Epson Scan, HP Smart, Canon IJ Scan Utility). "Microsoft Print to PDF" cannot scan.' },
        { t: 'Restart the printer and computer', d: 'Switch both off for 30 seconds. For a Wi-Fi printer, check the computer is on the same Wi-Fi network.' },
        { t: 'Reinstall the full driver package', d: 'Download the "full feature" driver from the printer maker\'s website, not just the basic driver — the basic one often prints but cannot scan.' }
      ], cause: 'If the printer prints but never scans after a full driver install, the scanner unit or its cable may be faulty.' },
      { id: 'error', name: 'Error light or "ink pad" message', bn: 'এরর লাইট / ইঙ্ক প্যাড মেসেজ', steps: [
        { t: 'Note the exact message', d: 'Write down the exact error code or which lights blink. Take a photo; it saves time when you ask for help.' },
        { t: 'Restart without paper and cartridges', d: 'Switch off, remove the paper, check nothing is inside, close all covers and switch on again.' },
        { t: '"Ink pad end of life" messages', d: 'This message means the waste-ink pad inside is full. It is a maintenance job, not a fault in the print head. Do not keep printing if ink is leaking under the printer.' }
      ], cause: 'Ink-pad messages need the waste-ink pad serviced and the counter reset. Other error codes point to a specific part; send us the code and we will tell you what it means.' }
    ]
  },
  {
    id: 'wifi', name: 'Wi-Fi / Internet', bn: 'ওয়াই-ফাই / ইন্টারনেট', icon: 'fa-solid fa-wifi', service: '/computer-laptop-service',
    problems: [
      { id: 'nointernet', name: 'Connected but no internet', bn: 'কানেক্টেড, কিন্তু নেট নেই', steps: [
        { t: 'Look at the lights on the fibre box', d: 'If a red "LOS" light is on or blinking, the fibre line from the provider is cut or loose. Only your internet provider can fix that — call them with your customer ID.' },
        { t: 'Restart in the right order', d: 'Switch off the fibre box (ONT) and the router. Wait 1 minute. Switch on the fibre box first, wait until its PON light is steady, then switch on the router.' },
        { t: 'Test on another device', d: 'If the phone works on Wi-Fi but the laptop does not, restart the laptop and use "Forget network" then reconnect. If nothing works on any device, it is the line or the router.' },
        { t: 'Check your plan', d: 'Open your provider\'s app and check the plan has not expired or hit its data limit.' }
      ], cause: 'If the provider confirms the line is fine, the router may have lost its settings (PPPoE login) or be failing. Router setup or replacement fixes it.' },
      { id: 'slowwifi', name: 'Slow or weak in some rooms', bn: 'কিছু ঘরে নেট স্লো / সিগন্যাল কম', steps: [
        { t: 'Test speed next to the router', d: 'Run our Internet Speed Check standing next to the router. If it is slow even there, the plan or the line is the limit, not the Wi-Fi.' },
        { t: 'Move the router', d: 'Place it high, in the middle of the house, away from steel almirahs, mirrors, the fridge and the microwave. Walls of brick and concrete cut the signal a lot.' },
        { t: 'Use the 5 GHz network nearby, 2.4 GHz far away', d: 'Dual-band routers show two names. 5 GHz is faster in the same room; 2.4 GHz reaches further through walls.' },
        { t: 'Restart once a week', d: 'Many cheap routers slow down after running for days. A weekly restart keeps them fast.' }
      ], cause: 'Homes with more than one floor or thick walls usually need a second access point, a mesh system or a wired run to the far rooms. A site check tells which suits your home.' },
      { id: 'password', name: 'Forgot Wi-Fi password / strangers using it', bn: 'পাসওয়ার্ড ভুলে গেছি / অন্যরা ব্যবহার করছে', steps: [
        { t: 'Find the password on a connected PC', d: 'On a Windows laptop already connected, open Settings → Network & internet → Wi-Fi → Hardware properties. Or, on an Android phone that is connected, open Wi-Fi → tap the network → Share to see a QR with the password.' },
        { t: 'Change it from the router page', d: 'The router label shows its address (often 192.168.0.1 or 192.168.1.1) and login. Open it in a browser, go to Wireless → Security and set a new WPA2 password of at least 12 characters.' },
        { t: 'Use our password generator', d: 'Our Password Generator makes a strong but easy-to-type Wi-Fi password, and our QR tool makes a code guests can scan instead of typing it.' }
      ], cause: 'If you cannot open the router page, the router may need a reset and a fresh setup with your provider\'s login details, which we can do on site.' }
    ]
  },
  {
    id: 'cctv', name: 'CCTV', bn: 'সিসিটিভি', icon: 'fa-solid fa-video', service: '/cctv-installation',
    problems: [
      { id: 'novideo', name: 'One camera shows "No video"', bn: 'একটা ক্যামেরায় ছবি নেই', steps: [
        { t: 'Check that camera\'s power', d: 'At night, look at the camera: a faint red glow means the IR lights have power. No glow at all usually means its power pin, adapter or the SMPS output is the problem.' },
        { t: 'Swap channels at the DVR', d: 'Swap the cable of the dead camera with a working one at the back of the DVR. If the problem moves to the other channel, the camera or cable is faulty; if it stays, that DVR input is faulty.' },
        { t: 'Check the connectors', d: 'Look at the BNC connector and DC pin near the camera, especially outdoors. Rust, water or a loose pin is the most common cause after rain.' }
      ], cause: 'Usually a loose or rusted connector, a failed power supply or a damaged cable. Less often the camera itself has died. All of these are quick to test with the right tools.' },
      { id: 'mobileview', name: 'Not visible on mobile app', bn: 'মোবাইলে দেখা যাচ্ছে না', steps: [
        { t: 'Check the internet at the site', d: 'Is the router at the site working? Check on a phone connected to that Wi-Fi. The recorder needs internet to show video on your mobile.' },
        { t: 'Restart the recorder and router', d: 'Switch off the DVR/NVR and the router for one minute. Start the router first, then the recorder.' },
        { t: 'Check the recorder network status', d: 'On the monitor, go to the recorder menu → Network → Platform/P2P/Cloud. It should say "Online". If it says offline, the network cable or settings are the problem.' },
        { t: 'Update the app and log in again', d: 'Update the CCTV app on your phone, log out and log in. If the password was changed recently, enter the new one.' }
      ], cause: 'If the recorder shows offline even with a working router, the LAN cable, DNS settings or P2P service need fixing. Remote viewing setup takes us only a short visit.' },
      { id: 'norecord', name: 'Not recording / HDD error', bn: 'রেকর্ড হচ্ছে না / HDD এরর', steps: [
        { t: 'Look for the HDD status', d: 'In the recorder menu open Storage / HDD. It should say "Normal". "Uninitialised", "Error" or "No HDD" means the disk is not being used.' },
        { t: 'Check the recording schedule', d: 'In Record → Schedule, make sure every camera is set to record (continuous or motion) for all 24 hours and all days.' },
        { t: 'Check playback', d: 'Open playback and look at yesterday. If footage stops at a certain date, the disk may be failing or the time and date of the recorder may be wrong.' }
      ], cause: 'An HDD error usually means the disk has failed or its cable is loose. The disk can be tested and replaced; footage already on a failed disk is often lost, so act quickly.' },
      { id: 'night', name: 'Picture bad at night', bn: 'রাতে ছবি খারাপ', steps: [
        { t: 'Clean the lens and dome', d: 'Wipe the camera glass with a soft cloth. Dust, spider webs and insects reflect the IR light and make the night picture white or hazy.' },
        { t: 'Remove nearby reflectors', d: 'A wall, ceiling or tree very close to the camera reflects IR back into the lens. Angle the camera slightly away.' },
        { t: 'Check the IR lights', d: 'At night look at the camera with your phone camera: you should see the IR LEDs glowing. If not, they or the power supply may be weak.' }
      ], cause: 'If cleaning does not help, the IR LEDs or the camera\'s night sensor may have failed, or the power supply is too weak at night when IR switches on.' },
      { id: 'password', name: 'Forgot DVR/NVR password', bn: 'DVR-এর পাসওয়ার্ড ভুলে গেছি', steps: [
        { t: 'Try the app login', d: 'If you can still see the cameras on your phone app, the app may show or let you reset the device password from its settings.' },
        { t: 'Use the recovery option on the monitor', d: 'On the recorder screen, click "Forgot password". Many recorders ask security questions or show a QR code to scan with the maker\'s app for a reset code. Only the owner, with the device in front of them, can do this.' },
        { t: 'Note the recorder\'s model and serial', d: 'Look at the sticker on the recorder. Makers reset passwords only for the verified owner, often with proof of purchase.' }
      ], cause: 'A password reset needs the owner present with the recorder. Bring it to us or ask for a visit; we help with the maker\'s official reset process.' },
      { id: 'time', name: 'Wrong date / time on recordings', bn: 'রেকর্ডিংয়ে তারিখ / সময় ভুল', steps: [
        { t: 'Set time and time zone', d: 'Recorder menu → System → General / Time. Set the time zone to GMT+05:30 (India) and correct the date and time.' },
        { t: 'Turn on automatic time (NTP)', d: 'In the same menu, enable NTP with a server such as time.google.com, so the time corrects itself when connected to the internet.' },
        { t: 'If it resets after every power cut', d: 'The recorder\'s small clock battery on the board is weak. It is a cheap part and a quick replacement.' }
      ], cause: 'Time that resets after a power cut means the recorder\'s clock battery needs replacing — wrong timestamps can make footage useless as evidence.' }
    ]
  },
  {
    id: 'mobile', name: 'Mobile phone', bn: 'মোবাইল', icon: 'fa-solid fa-mobile-screen-button', service: '/mobile-service',
    problems: [
      { id: 'charge', name: 'Not charging or charging slowly', bn: 'চার্জ হচ্ছে না / ধীরে হচ্ছে', steps: [
        { t: 'Try another cable and adapter', d: 'Cables fail far more often than phones. Try a different cable and adapter that you know work, in a different socket.' },
        { t: 'Clean the charging port', d: 'Switch the phone off. Look into the port with a torch. If you see lint, remove it very gently with a wooden toothpick — never a metal pin.' },
        { t: 'Restart and check battery health', d: 'Restart the phone. On iPhone check Settings → Battery → Battery Health. On Android, check the battery section of Settings or the phone care app.' }
      ], cause: 'If charging still fails with a good cable and clean port, the charging port or battery is likely worn and needs replacement.' },
      { id: 'battery', name: 'Battery drains fast', bn: 'ব্যাটারি তাড়াতাড়ি শেষ হয়', steps: [
        { t: 'See which app uses the battery', d: 'Open Settings → Battery. If one app uses much more than others, restrict its background use or uninstall it.' },
        { t: 'Lower the screen brightness and timeout', d: 'Turn on auto brightness and set the screen timeout to 30 seconds. The screen is the biggest battery user.' },
        { t: 'Update the phone', d: 'Install system updates; they often fix battery bugs.' }
      ], cause: 'Phones older than two years often have a worn battery. If health is below about 80% or the phone gets hot or swollen, replace the battery — a swollen battery is unsafe.' },
      { id: 'storage', name: 'Storage full, phone slow', bn: 'স্টোরেজ ফুল, ফোন স্লো', steps: [
        { t: 'Clear WhatsApp media', d: 'In WhatsApp, open Settings → Storage and data → Manage storage. Delete large forwarded videos and turn off auto-download for videos.' },
        { t: 'Back up photos, then free space', d: 'Back up photos to Google Photos or a computer, then use "Free up space" in the Photos app.' },
        { t: 'Remove unused apps', d: 'Uninstall apps you have not opened in a month and clear the cache of apps that use the most space.' }
      ], cause: 'If the phone stays slow with plenty of free space, a software reset after backing up your data usually helps. We can back up and reset it for you.' },
      { id: 'water', name: 'Fell in water', bn: 'জলে পড়ে গেছে', steps: [
        { t: 'Switch it off — do not charge', d: 'Turn the phone off straight away and do not plug it in. Remove the case and the SIM tray.' },
        { t: 'Dry the outside gently', d: 'Wipe it with a dry cloth and leave it standing upright in a dry, airy place. Do not use a hair dryer, oven or rice — heat damages the battery and rice dust gets in the ports.' },
        { t: 'Keep it off and bring it in', d: 'Water inside causes corrosion over the next days even if the phone seems fine. An inside cleaning gives the best chance.' }
      ], cause: 'Water damage needs the phone opened and cleaned quickly. Even "water-resistant" phones are not protected against salt water, tea or a worn seal.' },
      { id: 'screen', name: 'Screen cracked / touch not working', bn: 'স্ক্রিন ভাঙা / টাচ কাজ করছে না', steps: [
        { t: 'Restart the phone', d: 'Hold the power button (or power + volume down) for 10–15 seconds to force a restart. A frozen touch often comes back.' },
        { t: 'Remove the screen guard', d: 'A cracked or bubbled screen guard can block touch in parts of the screen. Peel it off and test again.' },
        { t: 'Back up while you still can', d: 'If part of the screen works, back up photos and WhatsApp now. A failing display can stop showing anything at all.' }
      ], cause: 'A cracked display or dead touch needs a screen replacement. Tell us the exact model for the part and price.' }
    ]
  }
];
