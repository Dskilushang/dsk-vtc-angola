import 'package:flutter/material.dart';

class TenantBrandConfig {
  final String tenantSlug;
  final String appName;
  final Color primaryColor;
  final bool allowPriceNegotiation;
  final bool allowFemaleDriverFilter;

  const TenantBrandConfig({
    required this.tenantSlug,
    required this.appName,
    required this.primaryColor,
    this.allowPriceNegotiation = true,
    this.allowFemaleDriverFilter = true,
  });
}

void main() {
  const demoProprio = TenantBrandConfig(
    tenantSlug: 'luanda-move',
    appName: 'Luanda Move',
    primaryColor: Color(0xFFE11D48),
  );
  runApp(WhiteLabelMobilityApp(config: demoProprio));
}

class WhiteLabelMobilityApp extends StatelessWidget {
  final TenantBrandConfig config;
  const WhiteLabelMobilityApp({super.key, required this.config});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: config.appName,
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: config.primaryColor),
        useMaterial3: true,
      ),
      home: RideBookingScreen(config: config),
    );
  }
}

class RideBookingScreen extends StatefulWidget {
  final TenantBrandConfig config;
  const RideBookingScreen({super.key, required this.config});

  @override
  State<RideBookingScreen> createState() => _RideBookingScreenState();
}

class _RideBookingScreenState extends State<RideBookingScreen> {
  String selectedCategory = 'ECONOMICO';
  int offeredPriceKz = 3500;
  bool femaleDriverOnly = false;

  final Map<String, Map<String, dynamic>> categories = {
    'KUPAPATA': {'label': 'Kupapata (Moto)', 'baseKz': 1800},
    'ECONOMICO': {'label': 'Económico (4 Lug.)', 'baseKz': 3500},
    'CONFORTO': {'label': 'Conforto (AC)', 'baseKz': 4800},
    'VAN_7L': {'label': 'Carrinha (7 Lug.)', 'baseKz': 7200},
    'INTERPROVINCIAL': {'label': 'Interprovincial', 'baseKz': 28000},
  };

  void selectCategory(String code) {
    setState(() {
      selectedCategory = code;
      offeredPriceKz = categories[code]!['baseKz'] as int;
    });
  }

  @override
  Widget build(BuildContext context) {
    final recommendedKz = categories[selectedCategory]!['baseKz'] as int;
    final minAllowedKz = (recommendedKz * 0.8).round();

    return Scaffold(
      appBar: AppBar(
        title: Text(widget.config.appName, style: const TextStyle(fontWeight: FontWeight.bold)),
        actions: [
          TextButton.icon(
            onPressed: () {},
            icon: const Icon(Icons.shield, color: Colors.redAccent),
            label: const Text('SOS', style: TextStyle(color: Colors.redAccent, fontWeight: FontWeight.bold)),
          ),
        ],
      ),
      body: Column(
        children: [
          Expanded(
            child: Container(
              width: double.infinity,
              color: const Color(0xFFE2E8F0),
              alignment: Alignment.center,
              child: const Text(
                'Carte GPS Temps Réel — Luanda\n(Mapbox / OpenStreetMap)',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
              ),
            ),
          ),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: const BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
              boxShadow: [BoxShadow(blurRadius: 12, color: Colors.black12)],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text('Recolha : Maianga, Luanda', style: TextStyle(fontWeight: FontWeight.w600)),
                const SizedBox(height: 6),
                const Text('Destino : Talatona, Belas Shopping', style: TextStyle(fontWeight: FontWeight.w600)),
                const Divider(height: 20),
                SizedBox(
                  height: 44,
                  child: ListView(
                    scrollDirection: Axis.horizontal,
                    children: categories.entries.map((entry) {
                      final active = selectedCategory == entry.key;
                      return Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ChoiceChip(
                          label: Text('${entry.value['label']} • ${entry.value['baseKz']} Kz'),
                          selected: active,
                          onSelected: (_) => selectCategory(entry.key),
                        ),
                      );
                    }).toList(),
                  ),
                ),
                if (widget.config.allowPriceNegotiation) ...[
                  const SizedBox(height: 14),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      OutlinedButton(
                        onPressed: offeredPriceKz - 200 >= minAllowedKz
                            ? () => setState(() => offeredPriceKz -= 200)
                            : null,
                        child: const Text('- 200 Kz'),
                      ),
                      Column(
                        children: [
                          const Text('O seu preço proposto', style: TextStyle(fontSize: 12, color: Colors.grey)),
                          Text('$offeredPriceKz Kz', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold)),
                        ],
                      ),
                      OutlinedButton(
                        onPressed: () => setState(() => offeredPriceKz += 200),
                        child: const Text('+ 200 Kz'),
                      ),
                    ],
                  ),
                ],
                if (widget.config.allowFemaleDriverFilter)
                  SwitchListTile(
                    contentPadding: EdgeInsets.zero,
                    title: const Text('Preferência: Motorista Mulher'),
                    value: femaleDriverOnly,
                    onChanged: (v) => setState(() => femaleDriverOnly = v),
                  ),
                ElevatedButton(
                  style: ElevatedButton.styleFrom(
                    backgroundColor: widget.config.primaryColor,
                    foregroundColor: Colors.white,
                    padding: const EdgeInsets.symmetric(vertical: 15),
                  ),
                  onPressed: () {},
                  child: Text(
                    'CHAMAR ${categories[selectedCategory]!['label']} ($offeredPriceKz Kz)',
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
