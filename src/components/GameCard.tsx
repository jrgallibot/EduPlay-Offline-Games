import React from 'react';
import { TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { COLORS } from '../theme/colors';

interface GameCardProps {
  title: string;
  icon: string;
  level: number;
  stars: number;
  category?: string;
  cardWidth?: `${number}%` | number;
  onPress: () => void;
}

export const GameCard: React.FC<GameCardProps> = React.memo(
  ({ title, icon, level, stars, category, cardWidth = '48%', onPress }) => {
    const safeStars = Math.max(0, Math.min(3, stars));
    return (
      <TouchableOpacity
        style={[styles.card, { width: cardWidth }]}
        onPress={onPress}
        activeOpacity={0.82}
        accessibilityRole="button"
        accessibilityLabel={`${title}, Level ${level}, ${safeStars} out of 3 stars`}
      >
        {category ? (
          <View style={styles.categoryPill}>
            <Text style={styles.categoryText}>{category}</Text>
          </View>
        ) : null}
        <View style={styles.iconContainer}>
          <Text style={styles.icon} accessibilityElementsHidden>
            {icon}
          </Text>
        </View>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        <View style={styles.statsContainer}>
          <Text style={styles.stats}>Lvl {level}</Text>
          <Text style={styles.stars} accessibilityLabel={`${safeStars} stars`}>
            {safeStars > 0 ? '⭐'.repeat(safeStars) : '☆☆☆'}
          </Text>
        </View>
      </TouchableOpacity>
    );
  }
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 14,
    marginBottom: 14,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.primarySoft,
    shadowColor: COLORS.primaryDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    minHeight: 172,
    justifyContent: 'space-between',
  },
  categoryPill: {
    alignSelf: 'flex-end',
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginBottom: 4,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primaryDark,
  },
  iconContainer: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 2,
    borderColor: COLORS.primaryBorder,
  },
  icon: {
    fontSize: 38,
  },
  title: {
    fontSize: 15,
    fontWeight: 'bold',
    color: COLORS.primaryDark,
    textAlign: 'center',
    marginBottom: 8,
    minHeight: 38,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.primaryLight,
  },
  stats: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '700',
  },
  stars: {
    fontSize: 13,
    color: COLORS.orangeDark,
  },
});
